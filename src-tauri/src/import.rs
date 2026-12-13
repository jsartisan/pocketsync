use std::cell::RefCell;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

use md5::{Digest, Md5};
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;

use crate::archive::{self, ArchiveError, ArchivedRom, MAX_BUFFERED_ROM_SIZE};
use crate::scan_cache::{self, CachedHashes, ScanCache};
use crate::systems::{self, SwitchContentKind};
use crate::{gamedb, library, rhash, rom_names, storage};

const TEXT_SNIFF_LENGTH: usize = 1024;
const HASH_CHUNK_SIZE: usize = 4 * 1024 * 1024;
const SAMPLE_LENGTH: u64 = 1024 * 1024;
/// Marks an `md5` column that holds a sampled fingerprint rather than the MD5 of the whole file.
pub const SAMPLED_PREFIX: &str = "sampled:";

/// What `rom.scan` resolves with, matching the renderer's `RomImportResult`. `imported` stays
/// empty; the renderer refetches the library after a scan.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RomImportResult {
    pub canceled: bool,
    pub imported: Vec<library::Rom>,
    pub failed: Vec<ImportFailure>,
    pub total_processed: usize,
}

impl RomImportResult {
    pub fn canceled() -> Self {
        Self {
            canceled: true,
            ..Self::default()
        }
    }
}

/// Why a file was not imported, so the renderer can group a long list of them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FailureKind {
    /// The library already holds this game.
    Duplicate,
    /// An archive that holds several games, or that can't be opened.
    Archive,
    /// The file or folder couldn't be read.
    Unreadable,
    Other,
}

/// A file the scan could not import, and why.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ImportFailure {
    pub file: String,
    pub reason: String,
    pub kind: FailureKind,
}

/// Why one ROM failed to import.
#[derive(Debug)]
pub(crate) struct ImportError {
    kind: FailureKind,
    pub(crate) reason: String,
}

impl From<String> for ImportError {
    fn from(reason: String) -> Self {
        Self {
            kind: FailureKind::Other,
            reason,
        }
    }
}

fn unreadable(err: impl ToString) -> ImportError {
    ImportError {
        kind: FailureKind::Unreadable,
        reason: err.to_string(),
    }
}

fn duplicate(filename: &str, existing: &str) -> ImportError {
    ImportError {
        kind: FailureKind::Duplicate,
        reason: format!("ROM \"{filename}\" already exists (duplicate of \"{existing}\")"),
    }
}

fn failure(file: &Path, error: ImportError) -> ImportFailure {
    ImportFailure {
        file: file.to_string_lossy().into_owned(),
        reason: error.reason,
        kind: error.kind,
    }
}

/// The payload of each `rom:import-progress` event.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportStatus {
    pub current_file: String,
}

#[derive(Debug, Default)]
pub struct ScanOutcome {
    pub processed: usize,
    pub failed: Vec<ImportFailure>,
    pub skipped: Vec<PathBuf>,
}

impl ScanOutcome {
    fn merge(&mut self, other: ScanOutcome) {
        self.processed += other.processed;
        self.failed.extend(other.failed);
        self.skipped.extend(other.skipped);
    }

    fn processed() -> Self {
        Self {
            processed: 1,
            ..Self::default()
        }
    }

    fn skipped(path: &Path) -> Self {
        Self {
            skipped: vec![path.to_path_buf()],
            ..Self::default()
        }
    }

    fn failed(failure: ImportFailure) -> Self {
        Self {
            failed: vec![failure],
            ..Self::default()
        }
    }
}

/// A ROM the scan found. A loose file's bytes are held only when it is cartridge-sized; an
/// archive's ROM is always in memory.
struct RomFile {
    source_path: PathBuf,
    len: u64,
    mtime_ms: i64,
    filename: String,
    rom_filename: String,
    content: RomContent,
}

enum RomContent {
    Loose(Option<Vec<u8>>),
    Archived(Vec<u8>),
}

pub type Progress<'a> = &'a dyn Fn(&str);

/// What every step of one import shares.
pub struct Scan<'a> {
    db: &'a Mutex<Connection>,
    cache: RefCell<ScanCache>,
    progress: Progress<'a>,
}

/// Imports every ROM under `dir` into the library and builds the result `rom.scan` returns.
/// Hashes are looked up in, and saved to, the scan cache of the library at `library_root`. A
/// cache that can't be saved, such as on a read-only drive, is logged and the import still counts.
pub fn import_folder(
    db: &Mutex<Connection>,
    dir: &Path,
    library_root: &Path,
    progress: Progress,
) -> RomImportResult {
    let outcome = scan_folder(db, dir, library_root, progress, |_| {});
    RomImportResult {
        canceled: false,
        imported: Vec::new(),
        failed: outcome.failed,
        total_processed: outcome.processed,
    }
}

/// What `rom.refresh` resolves with.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RefreshResult {
    pub added: usize,
    pub removed: usize,
    /// Files that could not be read or imported. Duplicates are left out, since every game
    /// already in the library comes back from the scan as one.
    pub failed: Vec<ImportFailure>,
}

/// Brings the library in line with its folder: imports files added since the last scan, then
/// drops the rows of games whose files are gone. The import runs first, so a game that was moved
/// keeps its row, tags and favorite. Only rows are removed, never files, and nothing is
/// removed while the folder can't be reached, such as with the drive unplugged.
pub fn refresh_library(
    db: &Mutex<Connection>,
    library_root: &Path,
    progress: Progress,
) -> Result<RefreshResult, String> {
    if !storage::metadata(library_root).is_ok_and(|meta| meta.is_dir) {
        return Err(format!(
            "The library folder {} can't be reached. Plug in the library drive and try again.",
            library_root.display()
        ));
    }
    let count = || -> Result<usize, String> {
        lock(db)?
            .query_row("SELECT COUNT(*) FROM roms", [], |row| row.get::<_, i64>(0))
            .map(|n| n as usize)
            .map_err(|err| err.to_string())
    };
    let before = count()?;
    let outcome = scan_folder(
        db,
        library_root,
        library_root,
        progress,
        ScanCache::forget_unseen,
    );
    let added = count()?.saturating_sub(before);
    let removed =
        library::remove_missing_under(&*lock(db)?, library_root).map_err(|err| err.to_string())?;
    let mut failed = outcome.failed;
    failed.retain(|failure| failure.kind != FailureKind::Duplicate);
    Ok(RefreshResult {
        added,
        removed,
        failed,
    })
}

fn scan_folder(
    db: &Mutex<Connection>,
    dir: &Path,
    library_root: &Path,
    progress: Progress,
    before_save: fn(&mut ScanCache),
) -> ScanOutcome {
    let scan = Scan {
        db,
        cache: RefCell::new(ScanCache::load(library_root)),
        progress,
    };
    let folder_system = dir
        .file_name()
        .and_then(|name| systems::system_for_folder(&name.to_string_lossy()));
    let outcome = scan_directory(&scan, dir, folder_system);
    let mut cache = scan.cache.borrow_mut();
    before_save(&mut cache);
    if let Err(err) = cache.save() {
        log::warn!(
            "Could not save the scan cache in {}: {err}",
            library_root.display()
        );
    }
    outcome
}

/// A folder named after a system (`switch`, `ps2`, `gamecube`) sets the system for everything
/// below it until a deeper system folder overrides it. Folders of BIOS files, saves and emulator
/// data below the scanned folder are passed over.
pub fn scan_directory(scan: &Scan, dir: &Path, folder_system: Option<&'static str>) -> ScanOutcome {
    // The listing carries each entry's type, size and modified time, so a folder on a drive the
    // phone reaches through the picker costs one call instead of one per file.
    let mut entries = match storage::read_dir_entries(dir) {
        Ok(entries) => entries,
        Err(err) => return ScanOutcome::failed(failure(dir, unreadable(err))),
    };
    // Node's readdir returns names sorted, which decides which of two copies is imported.
    entries.sort_by(|a, b| a.name.cmp(&b.name));
    let mut outcome = ScanOutcome::default();
    for entry in &entries {
        outcome.merge(scan_entry(scan, dir, entry, folder_system));
    }
    outcome
}

/// A file the scan listed.
struct FoundFile<'a> {
    path: PathBuf,
    filename: &'a str,
    len: u64,
    mtime_ms: i64,
    /// A zip or 7z the scan unpacks for the ROM inside, rather than a ROM itself.
    archive: bool,
}

fn scan_entry(
    scan: &Scan,
    dir: &Path,
    entry: &storage::DirEntry,
    folder_system: Option<&'static str>,
) -> ScanOutcome {
    let filename = entry.name.as_str();
    let full_path = dir.join(filename);
    if filename.starts_with('.') {
        return ScanOutcome::default();
    }
    if entry.meta.is_dir {
        if systems::is_non_game_folder(filename) {
            return ScanOutcome::default();
        }
        let system = systems::system_for_folder(filename).or(folder_system);
        return scan_directory(scan, &full_path, system);
    }
    if !entry.meta.is_file {
        return ScanOutcome::default();
    }

    scan.cache.borrow_mut().saw(&full_path);
    let ext = systems::extension(filename);
    // Arcade romsets are zips of many chip dumps, so an arcade folder imports the zip itself.
    let archive = ext == ".7z" || (ext == ".zip" && folder_system != Some(systems::ARCADE));
    let file = FoundFile {
        mtime_ms: entry
            .modified_ms
            .unwrap_or_else(|| scan_cache::mtime_ms(&full_path)),
        path: full_path,
        filename,
        len: entry.meta.len,
        archive,
    };
    if let Some(outcome) = import_unchanged(scan, &file, folder_system) {
        return outcome;
    }

    if ext == ".7z" {
        (scan.progress)(filename);
        return import_archive(scan, &file, folder_system, archive::read_rom_from_seven_zip);
    }
    if archive {
        (scan.progress)(filename);
        let outcome = import_archive(scan, &file, folder_system, archive::read_rom_from_zip);
        // A zip with no ROM inside falls through only outside console folders, where it may be
        // an arcade set.
        if outcome.skipped.is_empty() || folder_system.is_some() {
            return outcome;
        }
    }

    let Some(system) = rom_system(filename, folder_system) else {
        return ScanOutcome::skipped(&file.path);
    };

    (scan.progress)(filename);
    if file.len <= MAX_BUFFERED_ROM_SIZE {
        match read_head(&file.path) {
            Ok(head) if is_plain_text(&head) => return ScanOutcome::skipped(&file.path),
            Ok(_) => {}
            Err(err) => return ScanOutcome::failed(failure(&file.path, unreadable(err))),
        }
    }
    // The contents are read only when the scan cache has no hashes for the file.
    let rom = RomFile {
        source_path: file.path,
        len: file.len,
        mtime_ms: file.mtime_ms,
        filename: filename.to_string(),
        rom_filename: filename.to_string(),
        content: RomContent::Loose(None),
    };
    finish(&rom.source_path, import_rom(scan, &rom, system))
}

/// The system a ROM file belongs to. Switch updates and DLC are not games of their own.
fn rom_system(rom_filename: &str, folder_system: Option<&'static str>) -> Option<&'static str> {
    let system = systems::classify_rom_file(rom_filename, folder_system)?;
    if system == systems::SWITCH
        && systems::switch_content_kind(rom_filename) != SwitchContentKind::Base
    {
        return None;
    }
    Some(system)
}

fn finish(path: &Path, result: Result<(), ImportError>) -> ScanOutcome {
    match result {
        Ok(()) => ScanOutcome::processed(),
        Err(reason) => ScanOutcome::failed(failure(path, reason)),
    }
}

/// Imports a file that an earlier scan read and that has kept its size and modified time, from
/// its library row or its scan cache entry, without opening it. For a zip or 7z that skips
/// unpacking it, which is most of a rescan's time on a zipped library. `None` means the file
/// needs reading.
fn import_unchanged(
    scan: &Scan,
    file: &FoundFile,
    folder_system: Option<&'static str>,
) -> Option<ScanOutcome> {
    let file_path = file.path.to_string_lossy();
    let known = lock(scan.db).and_then(|conn| known_file(&conn, &file_path, file.len as i64));
    let known = match known {
        Ok(known) => known,
        Err(reason) => return Some(ScanOutcome::failed(failure(&file.path, reason.into()))),
    };
    if let Some(known) = known {
        let system = rom_system(&known.rom_filename, folder_system)?;
        (scan.progress)(file.filename);
        record_known(scan, &file.path, file.len, file.mtime_ms, &known);
        let result = lock(scan.db)
            .map_err(ImportError::from)
            .and_then(|conn| reclassify_known_file(&conn, &known, system));
        return Some(finish(&file.path, result));
    }

    let cached = scan
        .cache
        .borrow()
        .lookup(&file.path, file.len, file.mtime_ms)
        .cloned()?;
    let rom_filename = match &cached.rom_filename {
        Some(name) => name.clone(),
        None if !file.archive => file.filename.to_string(),
        None => return None,
    };
    let system = rom_system(&rom_filename, folder_system)?;
    (scan.progress)(file.filename);
    let result = add_hashed(
        scan,
        &file.path,
        file.filename,
        &rom_filename,
        system,
        cached,
    );
    Some(finish(&file.path, result))
}

fn import_archive(
    scan: &Scan,
    file: &FoundFile,
    folder_system: Option<&'static str>,
    read: fn(&Path, Option<&str>) -> Result<Option<ArchivedRom>, ArchiveError>,
) -> ScanOutcome {
    let found = match read(&file.path, folder_system) {
        Ok(found) => found,
        Err(err) => {
            let error = ImportError {
                kind: FailureKind::Archive,
                reason: err.reason,
            };
            return ScanOutcome::failed(failure(&file.path, error));
        }
    };
    let Some(ArchivedRom { rom_filename, data }) = found else {
        return ScanOutcome::skipped(&file.path);
    };
    let Some(system) = systems::classify_rom_file(&rom_filename, folder_system) else {
        return ScanOutcome::skipped(&file.path);
    };
    let rom = RomFile {
        source_path: file.path.clone(),
        len: file.len,
        mtime_ms: file.mtime_ms,
        filename: file.filename.to_string(),
        rom_filename,
        content: RomContent::Archived(data),
    };
    finish(&file.path, import_rom(scan, &rom, system))
}

fn read_head(path: &Path) -> std::io::Result<Vec<u8>> {
    let mut head = Vec::with_capacity(TEXT_SNIFF_LENGTH);
    storage::open(path)?
        .take(TEXT_SNIFF_LENGTH as u64)
        .read_to_end(&mut head)?;
    Ok(head)
}

/// A file whose first KB has no control characters is text, such as a cheat list named `.gb`.
pub(crate) fn is_plain_text(data: &[u8]) -> bool {
    let sample = &data[..data.len().min(TEXT_SNIFF_LENGTH)];
    !sample.is_empty()
        && sample
            .iter()
            .all(|&byte| byte >= 0x20 || matches!(byte, 0x09 | 0x0a | 0x0d))
}

/// The library row for one ROM.
#[derive(Debug, Clone, PartialEq)]
pub struct RomDraft {
    pub system: String,
    pub display_name: String,
    pub region: String,
    pub file_path: String,
    pub filename: String,
    pub rom_filename: String,
    pub size: i64,
    pub md5: String,
    pub file_crc32: String,
    pub ramd5: Option<String>,
    pub verified: bool,
}

fn lock(db: &Mutex<Connection>) -> Result<MutexGuard<'_, Connection>, String> {
    db.lock()
        .map_err(|_| "The database lock is poisoned".to_string())
}

/// The ROM a zip or 7z holds, which the scan cache keeps so a rescan need not unpack it.
fn archive_member(filename: &str, rom_filename: &str) -> Option<String> {
    matches!(systems::extension(filename).as_str(), ".zip" | ".7z")
        .then(|| rom_filename.to_string())
}

fn record_known(scan: &Scan, path: &Path, len: u64, mtime_ms: i64, known: &KnownFile) {
    scan.cache.borrow_mut().record(
        path,
        CachedHashes {
            size: len,
            mtime_ms,
            md5: known.md5.clone(),
            crc32: known.crc32.clone(),
            ramd5: known.ramd5.clone(),
            rom_filename: archive_member(&known.filename, &known.rom_filename),
        },
    );
}

fn import_rom(scan: &Scan, rom: &RomFile, system: &'static str) -> Result<(), ImportError> {
    let len = rom.len;
    let file_path = rom.source_path.to_string_lossy().into_owned();
    let known = known_file(&*lock(scan.db)?, &file_path, len as i64)?;
    if let Some(known) = known {
        record_known(scan, &rom.source_path, len, rom.mtime_ms, &known);
        return reclassify_known_file(&*lock(scan.db)?, &known, system);
    }

    let cached = scan
        .cache
        .borrow()
        .lookup(&rom.source_path, len, rom.mtime_ms)
        .cloned();
    let hashes = match cached {
        Some(hashes) => hashes,
        None => {
            let loaded;
            let rom = match &rom.content {
                RomContent::Loose(None) if len <= MAX_BUFFERED_ROM_SIZE => {
                    let data = storage::read(&rom.source_path).map_err(unreadable)?;
                    loaded = RomFile {
                        content: RomContent::Loose(Some(data)),
                        source_path: rom.source_path.clone(),
                        len,
                        mtime_ms: rom.mtime_ms,
                        filename: rom.filename.clone(),
                        rom_filename: rom.rom_filename.clone(),
                    };
                    &loaded
                }
                _ => rom,
            };
            let hashes = hash_rom(rom, system)?;
            scan.cache
                .borrow_mut()
                .record(&rom.source_path, hashes.clone());
            hashes
        }
    };
    add_hashed(
        scan,
        &rom.source_path,
        &rom.filename,
        &rom.rom_filename,
        system,
        hashes,
    )
}

fn add_hashed(
    scan: &Scan,
    path: &Path,
    filename: &str,
    rom_filename: &str,
    system: &'static str,
    hashes: CachedHashes,
) -> Result<(), ImportError> {
    let CachedHashes {
        size,
        md5,
        crc32,
        ramd5,
        ..
    } = hashes;
    let game = ramd5.as_deref().and_then(gamedb::lookup);
    let display_name = match game {
        Some(game) => game.title.clone(),
        None => rom_names::clean_display_name(rom_filename),
    };
    let draft = RomDraft {
        system: system.to_string(),
        display_name,
        region: rom_names::region_from_filename(rom_filename).to_string(),
        file_path: path.to_string_lossy().into_owned(),
        filename: filename.to_string(),
        rom_filename: rom_filename.to_string(),
        size: size as i64,
        md5,
        file_crc32: crc32,
        ramd5,
        verified: game.is_some(),
    };
    add_rom(&*lock(scan.db)?, &draft)
}

/// The library row for a loose ROM whose bytes are already in memory, such as a patched copy
/// that is not written yet.
pub fn draft_for_bytes(system: &str, file_path: &Path, data: Vec<u8>) -> Result<RomDraft, String> {
    let filename = file_path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    let len = data.len() as u64;
    let rom = RomFile {
        source_path: file_path.to_path_buf(),
        len,
        mtime_ms: 0,
        filename: filename.clone(),
        rom_filename: filename.clone(),
        content: RomContent::Loose(Some(data)),
    };
    let hashes = hash_rom(&rom, system).map_err(|err| err.reason)?;
    let game = hashes.ramd5.as_deref().and_then(gamedb::lookup);
    Ok(RomDraft {
        system: system.to_string(),
        display_name: match game {
            Some(game) => game.title.clone(),
            None => rom_names::clean_display_name(&filename),
        },
        region: rom_names::region_from_filename(&filename).to_string(),
        file_path: file_path.to_string_lossy().into_owned(),
        filename: filename.clone(),
        rom_filename: filename,
        size: len as i64,
        md5: hashes.md5,
        file_crc32: hashes.crc32,
        ramd5: hashes.ramd5,
        verified: game.is_some(),
    })
}

fn hash_rom(rom: &RomFile, system: &str) -> Result<CachedHashes, ImportError> {
    let ramd5 = ra_hash(rom, system)?;
    let file_hashes = match &rom.content {
        RomContent::Loose(Some(data)) => hash_bytes(data),
        RomContent::Loose(None) => sampled_hashes(&rom.source_path, rom.len).map_err(unreadable)?,
        RomContent::Archived(_) => hash_file(&rom.source_path).map_err(unreadable)?,
    };
    // An archive's MD5 is of the ROM inside it, so the same game zipped or loose dedupes.
    let md5 = match &rom.content {
        RomContent::Archived(data) => hash_bytes(data).md5,
        RomContent::Loose(_) => file_hashes.md5,
    };
    Ok(CachedHashes {
        size: rom.len,
        mtime_ms: rom.mtime_ms,
        md5,
        crc32: file_hashes.crc32,
        ramd5,
        rom_filename: archive_member(&rom.filename, &rom.rom_filename),
    })
}

fn ra_hash(rom: &RomFile, system: &str) -> Result<Option<String>, String> {
    let Some(console_id) = systems::get(system).and_then(|s| s.ra_console_id) else {
        return Ok(None);
    };
    // rcheevos can't hash .rvz, Dolphin's compressed container, so it has no RA hash.
    if systems::extension(&rom.rom_filename) == ".rvz" {
        return Ok(None);
    }
    let buffer = match &rom.content {
        RomContent::Loose(buffer) => buffer.as_deref(),
        RomContent::Archived(data) => Some(data.as_slice()),
    };
    // Arcade hashes come from the set's filename, so they always hash the file on disk.
    let hash = match buffer {
        Some(data) if console_id != systems::RA_CONSOLE_ARCADE => {
            rhash::ra_hash(console_id, &rom.rom_filename, Some(data))
        }
        _ => rhash::ra_hash(console_id, &rom.source_path.to_string_lossy(), None),
    };
    hash.map(Some)
}

pub struct FileHashes {
    pub md5: String,
    pub crc32: String,
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn hash_bytes(data: &[u8]) -> FileHashes {
    FileHashes {
        md5: hex(&Md5::digest(data)),
        crc32: format!("{:08x}", crc32fast::hash(data)),
    }
}

/// MD5 and CRC32 in one streamed pass, so disc images never need to fit in memory.
pub fn hash_file(path: &Path) -> std::io::Result<FileHashes> {
    let mut file = storage::open(path)?;
    let mut md5 = Md5::new();
    let mut crc = crc32fast::Hasher::new();
    let mut chunk = vec![0; HASH_CHUNK_SIZE];
    loop {
        let read = file.read(&mut chunk)?;
        if read == 0 {
            break;
        }
        md5.update(&chunk[..read]);
        crc.update(&chunk[..read]);
    }
    Ok(FileHashes {
        md5: hex(&md5.finalize()),
        crc32: format!("{:08x}", crc.finalize()),
    })
}

/// A disc image too big to buffer is identified by its size and the MD5 of 1 MB samples from its
/// start, middle and end, so a first scan reads a few MB of it instead of all of it. Its CRC32
/// stays empty until sync verifies a copy against the source.
fn sampled_hashes(path: &Path, size: u64) -> std::io::Result<FileHashes> {
    let mut file = storage::open(path)?;
    let mut md5 = Md5::new();
    md5.update(size.to_le_bytes());
    let mut sample = Vec::with_capacity(SAMPLE_LENGTH as usize);
    for offset in [0, size / 2, size.saturating_sub(SAMPLE_LENGTH)] {
        file.seek(SeekFrom::Start(offset))?;
        sample.clear();
        (&mut file).take(SAMPLE_LENGTH).read_to_end(&mut sample)?;
        md5.update(&sample);
    }
    Ok(FileHashes {
        md5: format!("{SAMPLED_PREFIX}{}", hex(&md5.finalize())),
        crc32: String::new(),
    })
}

/// A file the library already holds at the same path and size is not hashed again, because
/// hashing a library of disc images takes minutes. Its row only takes the system the file is
/// classified as now, which fixes rows an older import filed wrongly, such as a Wii `.rvz` filed
/// as GameCube. Returns whether the row was moved to another system.
/// A row already imported from this file, while the file keeps the size it had then.
struct KnownFile {
    id: String,
    filename: String,
    rom_filename: String,
    system: String,
    md5: String,
    crc32: String,
    ramd5: Option<String>,
}

fn known_file(conn: &Connection, file_path: &str, size: i64) -> Result<Option<KnownFile>, String> {
    conn.query_row(
        "SELECT id, filename, romFilename, system, md5, fileCrc32, ramd5 FROM roms WHERE filePath = ?1 AND size = ?2 LIMIT 1",
        params![file_path, size],
        |row| {
            Ok(KnownFile {
                id: row.get(0)?,
                filename: row.get(1)?,
                rom_filename: row.get(2)?,
                system: row.get(3)?,
                md5: row.get(4)?,
                crc32: row.get(5)?,
                ramd5: row.get(6)?,
            })
        },
    )
    .optional()
    .map_err(|err| err.to_string())
}

/// A file imported again under the same system is a duplicate. Under another system, its row
/// moves to that system.
fn reclassify_known_file(
    conn: &Connection,
    known: &KnownFile,
    system: &str,
) -> Result<(), ImportError> {
    if known.system == system {
        return Err(duplicate(&known.filename, &known.filename));
    }
    conn.execute(
        "UPDATE roms SET system = ?2, updatedAt = ?3 WHERE id = ?1",
        params![known.id, system, now_ms()],
    )
    .map_err(|err| err.to_string())?;
    Ok(())
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}

/// Inserts the ROM, or, when its content is already in the library under a file that is gone
/// from a connected drive, moves that row to the new file.
pub(crate) fn add_rom(conn: &Connection, rom: &RomDraft) -> Result<(), ImportError> {
    let existing: Option<(String, String, String)> = conn
        .query_row(
            "SELECT id, filePath, filename FROM roms WHERE md5 = ?1 LIMIT 1",
            [&rom.md5],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()
        .map_err(|err| err.to_string())?;

    let Some((id, existing_path, existing_filename)) = existing else {
        conn.execute(
            "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath, filename,
                               romFilename, size, md5, fileCrc32, ramd5, verified, tags, favorite, notes)
             VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, '[]', 0, '')",
            params![
                uuid::Uuid::new_v4().to_string(),
                now_ms(),
                rom.system,
                rom.display_name,
                rom.region,
                rom.file_path,
                rom.filename,
                rom.rom_filename,
                rom.size,
                rom.md5,
                rom.file_crc32,
                rom.ramd5,
                rom.verified,
            ],
        )
        .map_err(|err| err.to_string())?;
        return Ok(());
    };

    let availability = library::availability(Path::new(&existing_path));
    if existing_path != rom.file_path && !availability.exists && !availability.volume_disconnected {
        conn.execute(
            "UPDATE roms SET filePath = ?2, filename = ?3, romFilename = ?4, size = ?5, fileCrc32 = ?6,
                             ramd5 = ?7, verified = ?8, region = ?9, system = ?10, updatedAt = ?11
             WHERE id = ?1",
            params![
                id,
                rom.file_path,
                rom.filename,
                rom.rom_filename,
                rom.size,
                rom.file_crc32,
                rom.ramd5,
                rom.verified,
                rom.region,
                rom.system,
                now_ms(),
            ],
        )
        .map_err(|err| err.to_string())?;
        return Ok(());
    }
    Err(duplicate(&rom.filename, &existing_filename))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archive::tests::write_zip;
    use std::cell::RefCell;
    use std::fs;

    struct Library {
        dir: tempfile::TempDir,
        db: Mutex<Connection>,
    }

    fn library() -> Library {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        fs::create_dir(dir.path().join("roms")).unwrap();
        Library {
            dir,
            db: Mutex::new(conn),
        }
    }

    impl Library {
        fn roms(&self) -> PathBuf {
            self.dir.path().join("roms")
        }

        fn import(&self) -> (RomImportResult, Vec<String>) {
            let seen = RefCell::new(Vec::new());
            let result = import_folder(&self.db, &self.roms(), self.dir.path(), &|file| {
                seen.borrow_mut().push(file.to_string())
            });
            (result, seen.into_inner())
        }

        fn rows(&self) -> Vec<(String, String, String, String, bool)> {
            let conn = self.db.lock().unwrap();
            let mut stmt = conn
                .prepare("SELECT filename, romFilename, system, displayName, verified FROM roms ORDER BY filename")
                .unwrap();
            stmt.query_map([], |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get(3)?,
                    row.get(4)?,
                ))
            })
            .unwrap()
            .map(Result::unwrap)
            .collect()
        }
    }

    fn rom_bytes(seed: u8) -> Vec<u8> {
        (0..2048u32).map(|i| (i as u8) ^ seed).collect()
    }

    #[test]
    fn imports_loose_roms_zips_and_system_folders() {
        let lib = library();
        let roms = lib.roms();
        fs::write(roms.join("Tetris (World).gb"), rom_bytes(1)).unwrap();
        write_zip(
            &roms.join("Mario.zip"),
            &[("Super Mario (USA).nes", &rom_bytes(2))],
        );
        fs::create_dir(roms.join("ps2")).unwrap();
        fs::write(roms.join("ps2/Okami (USA).iso"), rom_bytes(3)).unwrap();
        fs::write(roms.join("notes.txt"), b"not a rom").unwrap();
        fs::write(roms.join(".hidden.gb"), rom_bytes(4)).unwrap();

        let (result, progress) = lib.import();

        assert_eq!(result.total_processed, 3);
        assert!(result.failed.is_empty(), "{:?}", result.failed);
        assert_eq!(
            progress,
            ["Mario.zip", "Tetris (World).gb", "Okami (USA).iso"]
        );
        assert_eq!(
            lib.rows(),
            [
                (
                    "Mario.zip".into(),
                    "Super Mario (USA).nes".into(),
                    "nes".into(),
                    "Super Mario".into(),
                    false
                ),
                (
                    "Okami (USA).iso".into(),
                    "Okami (USA).iso".into(),
                    "ps2".into(),
                    "Okami".into(),
                    false
                ),
                (
                    "Tetris (World).gb".into(),
                    "Tetris (World).gb".into(),
                    "gb".into(),
                    "Tetris".into(),
                    false
                ),
            ]
        );
    }

    #[test]
    fn writes_the_hashes_and_defaults_of_a_new_row() {
        let lib = library();
        let data = rom_bytes(7);
        let path = lib.roms().join("Pokemon (U).gba");
        fs::write(&path, &data).unwrap();
        lib.import();

        let conn = lib.db.lock().unwrap();
        let row: (String, String, String, String, i64, String, i64, Option<bool>, String) = conn
            .query_row(
                "SELECT md5, fileCrc32, ramd5, region, size, tags, createdAt, favorite, notes FROM roms",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?)),
            )
            .unwrap();
        assert_eq!(row.0, hex(&Md5::digest(&data)));
        assert_eq!(row.1, format!("{:08x}", crc32fast::hash(&data)));
        assert_eq!(row.2, row.0, "a GBA RA hash is the MD5 of the whole ROM");
        assert_eq!(row.3, "USA");
        assert_eq!(row.4, 2048);
        assert_eq!(row.5, "[]");
        assert!(row.6 > 0);
        assert_eq!(row.7, Some(false));
        assert_eq!(row.8, "");
    }

    #[test]
    fn a_second_scan_reports_each_rom_as_already_imported() {
        let lib = library();
        fs::write(lib.roms().join("Tetris.gb"), rom_bytes(1)).unwrap();
        lib.import();
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 0);
        assert_eq!(
            result.failed,
            [ImportFailure {
                file: lib.roms().join("Tetris.gb").to_string_lossy().into_owned(),
                reason: "ROM \"Tetris.gb\" already exists (duplicate of \"Tetris.gb\")".into(),
                kind: FailureKind::Duplicate,
            }]
        );
    }

    #[test]
    fn a_rescan_moves_a_row_an_older_import_filed_under_the_wrong_system() {
        let lib = library();
        let wii = lib.roms().join("wii");
        fs::create_dir(&wii).unwrap();
        fs::write(wii.join("Mario Galaxy (USA).rvz"), rom_bytes(1)).unwrap();
        lib.import();
        lib.db
            .lock()
            .unwrap()
            .execute("UPDATE roms SET system = 'gc'", [])
            .unwrap();

        let (result, _) = lib.import();

        assert!(result.failed.is_empty(), "{:?}", result.failed);
        assert_eq!(lib.rows()[0].2, "wii");
        let (result, _) = lib.import();
        assert_eq!(
            result.failed.len(),
            1,
            "a third scan finds it already right"
        );
    }

    #[test]
    fn a_copy_of_a_present_rom_is_a_duplicate_and_a_moved_rom_updates_its_row() {
        let lib = library();
        let roms = lib.roms();
        fs::write(roms.join("a.gb"), rom_bytes(1)).unwrap();
        fs::write(roms.join("b.gb"), rom_bytes(1)).unwrap();
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 1);
        assert_eq!(
            result.failed[0].reason,
            "ROM \"b.gb\" already exists (duplicate of \"a.gb\")"
        );

        fs::remove_file(roms.join("a.gb")).unwrap();
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 1);
        let rows = lib.rows();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].0, "b.gb");
    }

    #[test]
    fn a_refresh_adds_new_games_drops_deleted_ones_and_keeps_moved_ones() {
        let lib = library();
        let roms = lib.roms();
        fs::create_dir(roms.join("gb")).unwrap();
        fs::write(roms.join("gb/Tetris.gb"), rom_bytes(1)).unwrap();
        fs::write(roms.join("gb/Kirby.gb"), rom_bytes(2)).unwrap();
        fs::write(roms.join("gb/Zelda.gb"), rom_bytes(3)).unwrap();
        lib.import();
        lib.db
            .lock()
            .unwrap()
            .execute(
                "UPDATE roms SET favorite = 1 WHERE filename = 'Zelda.gb'",
                [],
            )
            .unwrap();

        fs::remove_file(roms.join("gb/Tetris.gb")).unwrap();
        fs::create_dir(roms.join("gb/Zelda")).unwrap();
        fs::rename(roms.join("gb/Zelda.gb"), roms.join("gb/Zelda/Zelda.gb")).unwrap();
        fs::write(roms.join("gb/Mario.gb"), rom_bytes(4)).unwrap();
        let result = refresh_library(&lib.db, lib.dir.path(), &|_| {}).unwrap();

        assert_eq!((result.added, result.removed), (1, 1));
        assert!(result.failed.is_empty(), "{:?}", result.failed);
        let names: Vec<_> = lib.rows().into_iter().map(|row| row.0).collect();
        assert_eq!(names, ["Kirby.gb", "Mario.gb", "Zelda.gb"]);
        let favorite: bool = lib
            .db
            .lock()
            .unwrap()
            .query_row(
                "SELECT favorite FROM roms WHERE filename = 'Zelda.gb'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert!(favorite, "the moved game kept its row");
        assert!(roms.join("gb/Kirby.gb").exists());
        let cache = fs::read_to_string(ScanCache::file_path(lib.dir.path())).unwrap();
        assert!(!cache.contains("Tetris.gb"), "{cache}");
        assert!(cache.contains("roms/gb/Mario.gb"), "{cache}");
    }

    #[test]
    fn a_refresh_with_the_library_folder_unreachable_removes_nothing() {
        let lib = library();
        fs::write(lib.roms().join("Tetris.gb"), rom_bytes(1)).unwrap();
        lib.import();

        let gone = lib.dir.path().join("unplugged/Emulation");
        assert!(refresh_library(&lib.db, &gone, &|_| {}).is_err());
        assert_eq!(lib.rows().len(), 1);
    }

    #[test]
    fn reports_zips_with_several_roms_and_skips_text_with_a_rom_extension() {
        let lib = library();
        let roms = lib.roms();
        write_zip(
            &roms.join("two.zip"),
            &[("a.gb", b"\x01"), ("b.gb", b"\x02")],
        );
        fs::write(roms.join("cheats.gb"), b"plain text cheats\n").unwrap();
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 0);
        assert_eq!(
            result.failed,
            [ImportFailure {
                file: roms.join("two.zip").to_string_lossy().into_owned(),
                reason: "Found multiple ROM files in zip file.".into(),
                kind: FailureKind::Archive,
            }]
        );
        assert!(lib.rows().is_empty());
    }

    #[test]
    fn passes_over_bios_and_emulator_data_folders() {
        let lib = library();
        let root = lib.dir.path();
        fs::create_dir_all(root.join("bios")).unwrap();
        write_zip(
            &root.join("bios/neogeo.zip"),
            &[("sm1.rom", b"\x01"), ("sp-s2.rom", b"\x02")],
        );
        let packs = root.join("roms/wiiu/graphicPacks/downloadedGraphicPacks/BotW/Mods");
        fs::create_dir_all(&packs).unwrap();
        fs::write(packs.join("rules.txt"), b"[Definition]\n").unwrap();
        write_zip(
            &packs.join("pack.zip"),
            &[("a.gb", b"\x01"), ("b.gb", b"\x02")],
        );
        fs::write(lib.roms().join("wiiu/Zelda (USA).wux"), rom_bytes(3)).unwrap();

        let result = import_folder(&lib.db, root, root, &|_| {});

        assert!(result.failed.is_empty(), "{:?}", result.failed);
        assert_eq!(result.total_processed, 1);
        assert_eq!(lib.rows()[0].2, "wiiu");
    }

    #[test]
    fn readme_files_in_system_folders_are_not_imported_as_genesis_games() {
        let lib = library();
        let roms = lib.roms();
        for folder in ["wiiu", "retroarch", "genesis"] {
            fs::create_dir_all(roms.join(folder)).unwrap();
            fs::write(
                roms.join(folder).join("README.md"),
                "# Put your games here\n\nCafé ✓ — see https://es-de.org\n",
            )
            .unwrap();
        }
        fs::write(roms.join("genesis/Sonic.md"), rom_bytes(1)).unwrap();
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 1);
        let rows = lib.rows();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].0, "Sonic.md");
    }

    #[test]
    fn skips_switch_updates_and_dlc() {
        let lib = library();
        let roms = lib.roms();
        fs::write(roms.join("Zelda [0100ABCD12345000].nsp"), rom_bytes(1)).unwrap();
        fs::write(roms.join("Zelda [0100ABCD12345800].nsp"), rom_bytes(2)).unwrap();
        fs::write(roms.join("Zelda [0100ABCD12345001].nsp"), rom_bytes(3)).unwrap();
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 1);
        assert_eq!(lib.rows()[0].0, "Zelda [0100ABCD12345000].nsp");
    }

    #[test]
    fn an_arcade_folder_imports_zips_as_romsets() {
        let lib = library();
        let arcade = lib.roms().join("arcade");
        fs::create_dir(&arcade).unwrap();
        write_zip(
            &arcade.join("pacman.zip"),
            &[("pacman.6e", b"\x01\x02"), ("pacman.6f", b"\x03")],
        );
        let (result, _) = lib.import();
        assert_eq!(result.total_processed, 1, "{:?}", result.failed);
        let rows = lib.rows();
        assert_eq!(rows[0].1, "pacman.zip");
        assert_eq!(rows[0].2, "arcade");
    }

    #[test]
    fn imports_an_es_de_style_library_under_the_right_systems() {
        let lib = library();
        let binary: &[u8] = &[0x00, 0x01, 0x02, 0xff, 0x10, 0x00];
        let fixtures: &[(&str, &[u8])] = &[
            (
                "switch/Some Game (Base Game)/Some Game [0100000000010000][v0].nsp",
                binary,
            ),
            (
                "switch/Some Game (Base Game)/Some Game [0100000000010800][v65536].nsp",
                binary,
            ),
            (
                "switch/Some Game (Base Game)/Some Game [DLC] [0100000000011001][v0].nsp",
                binary,
            ),
            ("switch/Some Game (Base Game)/._Some Game.nsp", binary),
            ("switch/Some Game (Base Game)/readme.txt", b"thanks"),
            ("switch/Cached Title/data/0001.bin", binary),
            ("ps2/Some Game (USA)/Some Game (USA).iso", binary),
            ("gamecube/Some Game (USA)/Some Game (USA).nkit.iso", binary),
            ("wii/Some Game (USA).rvz", binary),
            ("n3ds/Some Game (Europe).3ds", binary),
            ("fbneo/someset.zip", binary),
            ("wiiu/roms/Some Game USA.wux", binary),
            (
                "wiiu/graphicPacks/SomePack/README.md",
                b"# Some pack\n\nRead me.\n",
            ),
            (
                "loose/Some Genesis Game.md",
                &[0x00, 0x01, 0x02, 0xff, 0x10, 0x01],
            ),
        ];
        for (index, (relative, data)) in fixtures.iter().enumerate() {
            let path = lib.roms().join(relative);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            let mut data = data.to_vec();
            if data[0] == 0 {
                data.push(index as u8);
            }
            fs::write(path, data).unwrap();
        }

        let (result, _) = lib.import();

        let conn = lib.db.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT filePath, system FROM roms ORDER BY filePath")
            .unwrap();
        let imported: Vec<(String, String)> = stmt
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
            .unwrap()
            .map(|row| {
                let (path, system): (String, String) = row.unwrap();
                let relative = Path::new(&path).strip_prefix(lib.roms()).unwrap();
                (relative.to_string_lossy().into_owned(), system)
            })
            .collect();
        let expected: Vec<(String, String)> = [
            ("fbneo/someset.zip", "arcade"),
            ("loose/Some Genesis Game.md", "genesis"),
            ("n3ds/Some Game (Europe).3ds", "n3ds"),
            ("ps2/Some Game (USA)/Some Game (USA).iso", "ps2"),
            (
                "switch/Some Game (Base Game)/Some Game [0100000000010000][v0].nsp",
                "switch",
            ),
            ("wii/Some Game (USA).rvz", "wii"),
            ("wiiu/roms/Some Game USA.wux", "wiiu"),
        ]
        .iter()
        .map(|(path, system)| (path.to_string(), system.to_string()))
        .collect();
        assert_eq!(imported, expected);
        // A disc image small enough to buffer can't get a GameCube RA hash.
        assert_eq!(result.failed.len(), 1);
        assert!(result.failed[0].file.ends_with("Some Game (USA).nkit.iso"));
    }

    #[test]
    fn a_disc_image_too_big_to_buffer_gets_a_sampled_fingerprint_and_no_crc() {
        let lib = library();
        let ps2 = lib.roms().join("ps2");
        fs::create_dir(&ps2).unwrap();
        let big = MAX_BUFFERED_ROM_SIZE + 1;
        for (name, byte_in_middle) in [("A.iso", 1u8), ("B.iso", 2u8)] {
            let file = fs::File::create(ps2.join(name)).unwrap();
            file.set_len(big).unwrap();
            let mut file = std::io::BufWriter::new(file);
            file.seek(SeekFrom::Start(big / 2)).unwrap();
            std::io::Write::write_all(&mut file, &[byte_in_middle]).unwrap();
        }

        let (result, _) = lib.import();

        assert!(result.failed.is_empty(), "{:?}", result.failed);
        let conn = lib.db.lock().unwrap();
        let hashes: Vec<(String, String)> = conn
            .prepare("SELECT md5, fileCrc32 FROM roms ORDER BY filename")
            .unwrap()
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(hashes.len(), 2, "different middles are different games");
        assert!(hashes[0].0.starts_with(SAMPLED_PREFIX));
        assert_ne!(hashes[0].0, hashes[1].0);
        assert_eq!(hashes[0].1, "");
    }

    #[test]
    fn another_machine_reuses_the_hashes_saved_in_the_library() {
        let lib = library();
        fs::write(lib.roms().join("Tetris (World).gb"), rom_bytes(1)).unwrap();
        lib.import();
        let first = lib.rows();
        assert!(ScanCache::file_path(lib.dir.path()).exists());

        let cache_path = ScanCache::file_path(lib.dir.path());
        let saved = fs::read_to_string(&cache_path).unwrap();
        let md5 = hex(&Md5::digest(rom_bytes(1)));
        fs::write(&cache_path, saved.replace(&md5, "from-the-cache")).unwrap();
        let other = Library {
            db: Mutex::new(crate::db::open(&lib.dir.path().join("other.db")).unwrap()),
            dir: lib.dir,
        };

        let (result, _) = other.import();

        assert!(result.failed.is_empty(), "{:?}", result.failed);
        assert_eq!(other.rows(), first);
        let md5: String = other
            .db
            .lock()
            .unwrap()
            .query_row("SELECT md5 FROM roms", [], |row| row.get(0))
            .unwrap();
        assert_eq!(md5, "from-the-cache");
    }

    #[test]
    fn rescanning_a_library_imported_before_the_cache_saves_its_hashes() {
        let lib = library();
        fs::write(lib.roms().join("Tetris (World).gb"), rom_bytes(1)).unwrap();
        lib.import();
        let cache_path = ScanCache::file_path(lib.dir.path());
        fs::remove_file(&cache_path).unwrap();

        lib.import();

        let saved = fs::read_to_string(&cache_path).unwrap();
        assert!(saved.contains("roms/Tetris (World).gb"), "{saved}");
        assert!(saved.contains(&hex(&Md5::digest(rom_bytes(1)))), "{saved}");
    }

    #[test]
    fn a_rescan_takes_a_zipped_rom_from_the_cache_without_unpacking_it() {
        let lib = library();
        fs::create_dir(lib.roms().join("gba")).unwrap();
        let zip = lib.roms().join("gba/Metroid Fusion (USA).zip");
        write_zip(&zip, &[("Metroid Fusion (USA).gba", &rom_bytes(3))]);
        lib.import();
        let first = lib.rows();
        let modified = fs::metadata(&zip).unwrap().modified().unwrap();
        let unreadable = vec![0u8; fs::metadata(&zip).unwrap().len() as usize];
        fs::write(&zip, unreadable).unwrap();
        fs::File::options()
            .write(true)
            .open(&zip)
            .unwrap()
            .set_modified(modified)
            .unwrap();

        let (again, _) = lib.import();
        let other = Library {
            db: Mutex::new(crate::db::open(&lib.dir.path().join("other.db")).unwrap()),
            dir: lib.dir,
        };
        let (result, seen) = other.import();

        assert_eq!(again.failed.len(), 1, "{:?}", again.failed);
        assert_eq!(again.failed[0].kind, FailureKind::Duplicate);
        assert!(result.failed.is_empty(), "{:?}", result.failed);
        assert_eq!(seen, ["Metroid Fusion (USA).zip"]);
        assert_eq!(other.rows(), first);
        assert_eq!(first[0].1, "Metroid Fusion (USA).gba");
    }

    #[test]
    fn an_edited_file_is_hashed_again() {
        let lib = library();
        let path = lib.roms().join("Tetris (World).gb");
        fs::write(&path, rom_bytes(1)).unwrap();
        lib.import();
        lib.db
            .lock()
            .unwrap()
            .execute("DELETE FROM roms", [])
            .unwrap();
        let mut edited = rom_bytes(2);
        edited.push(0);
        fs::write(&path, &edited).unwrap();

        lib.import();

        let md5: String = lib
            .db
            .lock()
            .unwrap()
            .query_row("SELECT md5 FROM roms", [], |row| row.get(0))
            .unwrap();
        assert_eq!(md5, hex(&Md5::digest(&edited)));
    }

    #[test]
    fn streamed_file_hashes_match_hashing_the_bytes_at_once() {
        let dir = tempfile::tempdir().unwrap();
        let data: Vec<u8> = (0..(9 * 1024 * 1024 + 7))
            .map(|i: u32| (i * 31) as u8)
            .collect();
        let path = dir.path().join("game.bin");
        fs::write(&path, &data).unwrap();
        let streamed = hash_file(&path).unwrap();
        let whole = hash_bytes(&data);
        assert_eq!(streamed.md5, whole.md5);
        assert_eq!(streamed.crc32, whole.crc32);
    }
}

#[cfg(test)]
mod bench {
    use super::*;
    use crate::archive::tests::write_zip;
    use std::fs;
    use std::time::Instant;

    fn pseudo_random(seed: u64, len: usize) -> Vec<u8> {
        let mut state = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        (0..len)
            .map(|_| {
                state ^= state << 13;
                state ^= state >> 7;
                state ^= state << 17;
                state as u8
            })
            .collect()
    }

    fn bytes_read() -> u64 {
        fs::read_to_string("/proc/self/io")
            .ok()
            .and_then(|io| {
                io.lines()
                    .find_map(|line| line.strip_prefix("rchar: ")?.parse().ok())
            })
            .unwrap_or(0)
    }

    /// `SCAN_BENCH_DIR=/tmp/bench cargo test --release --lib bench -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn warm_scan() {
        let root = PathBuf::from(std::env::var("SCAN_BENCH_DIR").unwrap());
        let roms = root.join("roms");
        if !roms.exists() {
            fs::create_dir_all(roms.join("gba")).unwrap();
            fs::create_dir_all(roms.join("snes")).unwrap();
            for i in 0..2000u64 {
                fs::write(
                    roms.join(format!("gba/Game {i}.gba")),
                    pseudo_random(i, 256 * 1024),
                )
                .unwrap();
            }
            for i in 0..400u64 {
                let data = pseudo_random(10_000 + i, 2 * 1024 * 1024);
                write_zip(
                    &roms.join(format!("snes/Game {i}.zip")),
                    &[(&format!("Game {i}.sfc"), &data)],
                );
            }
        }
        let _ = fs::remove_file(ScanCache::file_path(&root));
        let _ = fs::remove_file(root.join("a.db"));
        let _ = fs::remove_file(root.join("b.db"));
        let time = |db: &str, label: &str| {
            let conn = Mutex::new(crate::db::open(&root.join(db)).unwrap());
            let read_before = bytes_read();
            let started = Instant::now();
            let result = import_folder(&conn, &roms, &root, &|_| {});
            println!(
                "{label}: {:?}, {} MB read ({} processed, {} failed)",
                started.elapsed(),
                (bytes_read() - read_before) / 1_000_000,
                result.total_processed,
                result.failed.len()
            );
        };
        time("a.db", "cold scan");
        time("a.db", "rescan, same machine");
        time("b.db", "other machine, cache warm");
    }
}
