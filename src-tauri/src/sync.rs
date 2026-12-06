use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::devices;
use crate::library::{self, Rom};
use crate::profiles::{self, DeviceProfile};

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncOptions {
    pub clean_destination: bool,
    pub verify_files: bool,
    pub use_clean_names: bool,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
    Idle,
    Preparing,
    Copying,
    Done,
}

/// The renderer reads `error.message`.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct SyncError {
    name: &'static str,
    pub message: String,
}

impl SyncError {
    pub fn new(message: impl Into<String>) -> Self {
        Self {
            name: "SyncError",
            message: message.into(),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SkipKind {
    UnsupportedSystem,
    UnsupportedFormat,
    FileExists,
    MissingSystemMapping,
    VolumeUnreachable,
}

#[derive(Debug, Clone, Serialize)]
pub struct SkipReason {
    pub rom: Rom,
    pub reason: SkipKind,
    pub details: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct FailReason {
    pub rom: Rom,
    pub error: SyncError,
}

/// The renderer's `SyncStatus`. Every selected file ends as processed, skipped or failed.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub phase: Phase,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_file: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<SyncError>,
    pub total_files: usize,
    pub files_processed: usize,
    pub progress_percent: u32,
    pub files_skipped: Vec<SkipReason>,
    pub files_failed: Vec<FailReason>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saves: Option<crate::saves::SavesReport>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub esde: Option<crate::esde::EsdeReport>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub playlists: Option<crate::playlists::PlaylistReport>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bios: Option<BiosReport>,
}

/// What a sync copied into the profile's BIOS folder.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BiosReport {
    pub copied: usize,
    /// The first failure, such as a full card.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// Copies the library's BIOS files for the synced games' systems into the profile's BIOS folder,
/// skipping files the device already holds at the same size.
fn sync_bios(games: &[crate::esde::DeviceGame], source: &SyncSource, bios_dir: &str) -> BiosReport {
    let systems = games.iter().map(|game| game.rom.system.as_str()).collect();
    let mut report = BiosReport::default();
    let target = join_under(&source.mount, bios_dir);
    for name in crate::system_files::flat_bios_files(&source.library_root, &systems) {
        let (from, to) = (
            source.library_root.join("bios").join(&name),
            target.join(&name),
        );
        let same = match (crate::storage::metadata(&from), std::fs::metadata(&to)) {
            (Ok(library), Ok(device)) => library.len == device.len(),
            _ => false,
        };
        if same {
            continue;
        }
        match crate::installs::copy_file(&from, &to) {
            Ok(()) => report.copied += 1,
            Err(err) => {
                report
                    .error
                    .get_or_insert(format!("Couldn't copy {name}: {err}"));
            }
        }
    }
    report
}

/// Holds the status and sends a copy to the renderer on every `notify`.
struct Notifier<'a> {
    status: SyncStatus,
    emit: &'a mut dyn FnMut(&SyncStatus),
}

impl Notifier<'_> {
    fn notify(&mut self) {
        let SyncStatus {
            total_files,
            files_processed,
            ..
        } = self.status;
        self.status.progress_percent = if total_files == 0 {
            0
        } else {
            ((files_processed as f64 / total_files as f64) * 100.0).round() as u32
        };
        (self.emit)(&self.status);
    }

    fn phase(&mut self, phase: Phase) -> &mut Self {
        self.status.phase = phase;
        self
    }

    fn current_file(&mut self, name: &str) -> &mut Self {
        self.status.current_file = Some(name.to_string());
        self
    }

    fn skip(&mut self, rom: &Rom, reason: SkipKind, details: String) -> &mut Self {
        self.status.files_skipped.push(SkipReason {
            rom: rom.clone(),
            reason,
            details,
        });
        self.status.files_processed += 1;
        self
    }

    fn fail(&mut self, rom: &Rom, message: String) -> &mut Self {
        self.status.files_failed.push(FailReason {
            rom: rom.clone(),
            error: SyncError::new(message),
        });
        self.status.files_processed += 1;
        self
    }
}

/// One sync at a time: the device it runs for, and its cancel flag.
#[derive(Default)]
pub struct SyncState {
    cancelled: AtomicBool,
    device: Mutex<Option<String>>,
}

impl SyncState {
    pub fn is_syncing(&self, device_id: &str) -> bool {
        self.device
            .lock()
            .is_ok_and(|device| device.as_deref() == Some(device_id))
    }

    pub fn cancel(&self) {
        self.cancelled.store(true, Ordering::SeqCst);
    }

    fn begin(&self, device_id: &str) {
        self.cancelled.store(false, Ordering::SeqCst);
        if let Ok(mut device) = self.device.lock() {
            *device = Some(device_id.to_string());
        }
    }

    fn end(&self) {
        if let Ok(mut device) = self.device.lock() {
            *device = None;
        }
    }
}

/// Everything a sync reads from the library, loaded before any file is touched.
pub struct SyncSource {
    mount: PathBuf,
    profile: DeviceProfile,
    roms: Vec<Rom>,
    /// Empty when the profile names no save folders or the library drive is unplugged.
    saves: Vec<crate::saves::SaveFolder>,
    library_root: PathBuf,
    /// Set when the profile runs ES-DE.
    esde: Option<crate::esde::Target>,
}

pub fn load_source(
    conn: &Connection,
    device_id: &str,
    library_root: &str,
    home: &Path,
) -> Result<SyncSource, SyncError> {
    let db_error = |err: rusqlite::Error| SyncError::new(format!("Sync failed: {err}"));
    let device = devices::find(conn, device_id)
        .map_err(db_error)?
        .ok_or_else(|| SyncError::new(format!("Device with id {device_id} not found")))?;
    let mount = devices::mount_of(&device)
        .ok_or_else(|| SyncError::new(format!("Device {} has no mount path", device.name)))?;
    if !Path::new(mount).exists() {
        return Err(SyncError::new(format!(
            "Device mount path {mount} is not accessible"
        )));
    }
    let profile = profiles::list(conn)
        .map_err(db_error)?
        .into_iter()
        .find(|profile| profile.id == device.profile_id)
        .ok_or_else(|| SyncError::new(format!("Device profile {} not found", device.profile_id)))?;
    let mount = PathBuf::from(mount);
    let roms = library::list_roms(conn).map_err(db_error)?;
    let saves = if library::availability(Path::new(library_root)).exists {
        crate::saves::folders(&profile, library_root, &mount, &roms)
    } else {
        Vec::new()
    };
    let esde = profile.esde.as_ref().map(|config| {
        let rom_dir = join_under(&mount, &profile.rom_base_path);
        crate::esde::target(config, &mount, &rom_dir, home)
    });
    Ok(SyncSource {
        roms,
        library_root: PathBuf::from(library_root),
        mount,
        profile,
        saves,
        esde,
    })
}

/// Joins a profile path such as `/Roms/` under a mount, the way Node's `path.join` does.
pub(crate) fn join_under(base: &Path, relative: &str) -> PathBuf {
    let mut joined = base.to_path_buf();
    for part in relative.split(['/', '\\']).filter(|part| !part.is_empty()) {
        joined.push(part);
    }
    joined
}

/// Node's `path.extname`: the last `.suffix`, or empty for dotfiles and names without one.
fn extname(name: &str) -> &str {
    let base = name.rsplit(['/', '\\']).next().unwrap_or(name);
    match base.rfind('.') {
        Some(0) | None => "",
        Some(dot) => &base[dot..],
    }
}

/// Drops the characters FAT32 and exFAT refuse.
pub(crate) fn sanitize_filename(name: &str) -> String {
    name.chars()
        .filter(|c| !matches!(c, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect()
}

/// A disc image imported with a sampled fingerprint has no CRC32 yet, so the source is read now.
fn source_crc32(rom: &Rom) -> std::io::Result<String> {
    if rom.file_crc32.is_empty() {
        return crc32_of(crate::storage::open(Path::new(&rom.file_path))?);
    }
    Ok(rom.file_crc32.clone())
}

/// Copies a ROM out of the library, which may sit on a drive only `storage` can open.
fn copy_file_out(source: &Path, destination: &Path) -> std::io::Result<u64> {
    let mut from = crate::storage::open(source)?;
    let mut to = std::fs::File::create(destination)?;
    std::io::copy(&mut from, &mut to)
}

pub fn crc32_file(path: &Path) -> std::io::Result<String> {
    crc32_of(std::fs::File::open(path)?)
}

pub(crate) fn crc32_of(mut file: impl Read) -> std::io::Result<String> {
    let mut hasher = crc32fast::Hasher::new();
    let mut buffer = vec![0; 1 << 20];
    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(format!("{:08x}", hasher.finalize()))
}

/// The ROMs in the selected tags that the profile can take. The rest are recorded as skipped.
fn filter_roms<'a>(
    roms: &'a [Rom],
    tag_ids: &[String],
    profile: &DeviceProfile,
    notifier: &mut Notifier,
) -> Vec<&'a Rom> {
    let mut selected = Vec::new();
    for rom in roms {
        let tagged = rom
            .tags
            .as_ref()
            .is_some_and(|tags| tags.iter().any(|tag| tag_ids.contains(tag)));
        if !tagged {
            continue;
        }
        if rom.volume_disconnected {
            notifier.skip(
                rom,
                SkipKind::VolumeUnreachable,
                "ROM is on a disconnected drive".into(),
            );
            continue;
        }
        let Some(mapping) = profile.system_mappings.get(&rom.system) else {
            notifier.skip(
                rom,
                SkipKind::UnsupportedSystem,
                format!(
                    "System {} not supported by profile {}",
                    rom.system, profile.name
                ),
            );
            continue;
        };
        let extension = extname(&rom.filename);
        if !mapping
            .supported_formats
            .iter()
            .any(|format| format == extension)
        {
            notifier.skip(
                rom,
                SkipKind::UnsupportedFormat,
                format!("Format {extension} not supported for system {}", rom.system),
            );
            continue;
        }
        selected.push(rom);
    }
    selected
}

/// Copies one ROM, or records why it was skipped or failed, and returns the ROM's file name on the
/// device when it is there now. Errs only on a fault that stops the sync.
fn copy_rom(
    rom: &Rom,
    source: &SyncSource,
    options: SyncOptions,
    notifier: &mut Notifier,
) -> Result<Option<String>, SyncError> {
    let profile = &source.profile;
    let Some(mapping) = profile.system_mappings.get(&rom.system) else {
        notifier
            .skip(
                rom,
                SkipKind::MissingSystemMapping,
                format!(
                    "No system mapping for {} in profile {}",
                    rom.system, profile.name
                ),
            )
            .notify();
        return Ok(None);
    };
    notifier.current_file(&rom.display_name).notify();

    let source_name = Path::new(&rom.file_path)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    let name = if options.use_clean_names {
        let disc = crate::playlists::disc_number(&source_name)
            .map_or(String::new(), |disc| format!(" (Disc {disc})"));
        format!("{}{disc}{}", rom.display_name, extname(&source_name))
    } else {
        source_name
    };
    let dir = join_under(
        &join_under(&source.mount, &profile.rom_base_path),
        &mapping.folder_name,
    );
    let device_name = sanitize_filename(&name);
    let destination = dir.join(&device_name);
    std::fs::create_dir_all(&dir).map_err(|err| SyncError::new(format!("Sync failed: {err}")))?;

    if destination.exists() {
        notifier
            .skip(
                rom,
                SkipKind::FileExists,
                format!("File already exists at {}", destination.display()),
            )
            .notify();
        return Ok(Some(device_name));
    }
    if let Err(err) = copy_file_out(Path::new(&rom.file_path), &destination) {
        notifier
            .fail(rom, format!("Failed to copy {}: {err}", rom.filename))
            .notify();
        return Ok(None);
    }
    if options.verify_files {
        let problem = match (crc32_file(&destination), source_crc32(rom)) {
            (Ok(crc), Ok(expected)) if crc == expected => None,
            (Err(err), _) | (_, Err(err)) => {
                Some(format!("Failed to verify {}: {err}", rom.filename))
            }
            _ => Some("Copy verification failed: checksum mismatch".to_string()),
        };
        if let Some(message) = problem {
            let _ = std::fs::remove_file(&destination);
            notifier.fail(rom, message).notify();
            return Ok(None);
        }
    }
    notifier.status.files_processed += 1;
    notifier.notify();
    Ok(Some(device_name))
}

const MACOS_DIRS: &[&str] = &[
    ".Spotlight-V100",
    ".fseventsd",
    ".Trashes",
    ".TemporaryItems",
];

/// Removes `.DS_Store`, `._*` AppleDouble files and macOS system folders from the tree.
fn clean_macos_hidden_files(dir: &Path) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_dir() && MACOS_DIRS.contains(&name.as_str()) {
            let _ = std::fs::remove_dir_all(&path);
        } else if kind.is_dir() {
            clean_macos_hidden_files(&path);
        } else if kind.is_file() && (name == ".DS_Store" || name.starts_with("._")) {
            let _ = std::fs::remove_file(&path);
        }
    }
}

/// Copies the selected ROMs and returns the ones now on the device, under their file names there.
fn copy_all<'a>(
    source: &'a SyncSource,
    tag_ids: &[String],
    options: SyncOptions,
    cancelled: &AtomicBool,
    notifier: &mut Notifier,
) -> Result<Vec<crate::esde::DeviceGame<'a>>, SyncError> {
    let destination = join_under(&source.mount, &source.profile.rom_base_path);
    if options.clean_destination {
        if let Err(err) = std::fs::remove_dir_all(&destination) {
            if err.kind() != std::io::ErrorKind::NotFound {
                return Err(SyncError::new(format!(
                    "Failed to clean destination {}: {err}",
                    destination.display()
                )));
            }
        }
    }

    let selected = filter_roms(&source.roms, tag_ids, &source.profile, notifier);
    notifier.status.total_files = selected.len() + notifier.status.files_skipped.len();
    notifier.notify();
    let mut on_device = Vec::new();
    if selected.is_empty() {
        notifier.phase(Phase::Done).current_file("").notify();
        return Ok(on_device);
    }

    notifier.phase(Phase::Copying).notify();
    for rom in selected {
        if cancelled.load(Ordering::SeqCst) {
            return Err(SyncError::new("Sync was cancelled"));
        }
        if let Some(file_name) = copy_rom(rom, source, options, notifier)? {
            let folder = &source.profile.system_mappings[&rom.system].folder_name;
            on_device.push(crate::esde::DeviceGame {
                rom,
                folder,
                file_name,
            });
        }
    }
    clean_macos_hidden_files(&destination);
    notifier.phase(Phase::Done).current_file("").notify();
    Ok(on_device)
}

/// Runs a whole sync for the device, streaming each status to `emit`. Blocks until it finishes.
pub fn run(
    state: &SyncState,
    device_id: &str,
    tag_ids: &[String],
    options: SyncOptions,
    load: impl FnOnce() -> Result<SyncSource, SyncError>,
    emit: &mut dyn FnMut(&SyncStatus),
) -> Result<SyncStatus, SyncError> {
    state.begin(device_id);
    let mut notifier = Notifier {
        status: SyncStatus {
            phase: Phase::Idle,
            current_file: None,
            error: None,
            total_files: 0,
            files_processed: 0,
            progress_percent: 0,
            files_skipped: Vec::new(),
            files_failed: Vec::new(),
            saves: None,
            esde: None,
            bios: None,
            playlists: None,
        },
        emit,
    };
    notifier.phase(Phase::Preparing).notify();
    let result = load().and_then(|source| {
        let on_device = copy_all(&source, tag_ids, options, &state.cancelled, &mut notifier)?;
        if let Some(bios_dir) = &source.profile.bios_base_path {
            notifier.status.bios = Some(sync_bios(&on_device, &source, bios_dir));
            notifier.notify();
        }
        let rom_dir = join_under(&source.mount, &source.profile.rom_base_path);
        notifier.status.playlists = crate::playlists::write(&on_device, &rom_dir, &source.profile);
        if let Some(target) = &source.esde {
            notifier.status.esde =
                Some(crate::esde::sync(&on_device, &source.library_root, target));
            notifier.notify();
        }
        if !source.saves.is_empty() {
            notifier.status.saves = Some(crate::saves::sync(&source.saves, &source.mount));
            notifier.notify();
        }
        Ok(())
    });
    state.end();
    match result {
        Ok(()) => Ok(notifier.status),
        Err(error) => {
            notifier.status.error = Some(error.clone());
            notifier.current_file("").notify();
            Err(error)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::params;

    struct Library {
        dir: tempfile::TempDir,
        conn: Connection,
        card: PathBuf,
    }

    const OPTIONS: SyncOptions = SyncOptions {
        clean_destination: false,
        verify_files: true,
        use_clean_names: false,
    };

    fn library() -> Library {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        let card = dir.path().join("card");
        std::fs::create_dir(&card).unwrap();
        conn.execute(
            "INSERT INTO devices (id, createdAt, updatedAt, name, profileId, deviceInfo) VALUES ('sd', 1, 1, 'SD', 'onion-os', ?1)",
            params![serde_json::json!({ "mount": card, "size": 1 }).to_string()],
        )
        .unwrap();
        Library { dir, conn, card }
    }

    fn add_rom(lib: &Library, id: &str, system: &str, file: &str, tags: &str) {
        let path = lib.dir.path().join(file);
        std::fs::write(&path, id.as_bytes()).unwrap();
        let crc = crc32_file(&path).unwrap();
        lib.conn
            .execute(
                "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath, filename, romFilename, size, md5, fileCrc32, verified, tags)
                 VALUES (?1, 1, 1, ?2, ?3, 'USA', ?4, ?5, ?5, 3, ?1, ?6, 0, ?7)",
                params![id, system, format!("{id}: The Game"), path.to_str(), file, crc, tags],
            )
            .unwrap();
    }

    fn sync(
        lib: &Library,
        options: SyncOptions,
    ) -> (Result<SyncStatus, SyncError>, Vec<SyncStatus>) {
        let state = SyncState::default();
        let mut events = Vec::new();
        let result = run(
            &state,
            "sd",
            &["handheld".to_string()],
            options,
            || {
                load_source(
                    &lib.conn,
                    "sd",
                    lib.dir.path().to_str().unwrap(),
                    &lib.dir.path().join("home"),
                )
            },
            &mut |status| events.push(status.clone()),
        );
        assert!(
            !state.is_syncing("sd"),
            "the device is free once the sync ends"
        );
        (result, events)
    }

    fn skipped(status: &SyncStatus) -> Vec<(&str, SkipKind)> {
        status
            .files_skipped
            .iter()
            .map(|skip| (skip.rom.id.as_str(), skip.reason))
            .collect()
    }

    #[test]
    fn copies_tagged_roms_into_the_profile_folders_then_skips_them() {
        let lib = library();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        add_rom(&lib, "mario", "snes", "Mario.sfc", r#"["handheld"]"#);
        add_rom(&lib, "other", "gb", "Other.gb", r#"["rpg"]"#);
        add_rom(&lib, "zipped", "gb", "Zipped.txt", r#"["handheld"]"#);
        add_rom(&lib, "wiiu", "wiiu", "Game.wux", r#"["handheld"]"#);

        let (first, events) = sync(&lib, OPTIONS);
        let first = first.unwrap();
        assert_eq!(first.phase, Phase::Done);
        assert_eq!(first.total_files, 4);
        assert_eq!(first.files_processed, 4);
        assert_eq!(first.progress_percent, 100);
        assert_eq!(
            skipped(&first),
            [
                ("zipped", SkipKind::UnsupportedFormat),
                ("wiiu", SkipKind::UnsupportedSystem)
            ]
        );
        assert_eq!(events.first().unwrap().phase, Phase::Preparing);
        assert!(events
            .iter()
            .any(|status| status.current_file.as_deref() == Some("tetris: The Game")));
        assert_eq!(
            std::fs::read(lib.card.join("Roms/GB/Tetris.gb")).unwrap(),
            b"tetris"
        );
        assert!(lib.card.join("Roms/SFC/Mario.sfc").exists());
        assert!(!lib.card.join("Roms/GB/Other.gb").exists());

        let (second, _) = sync(&lib, OPTIONS);
        let second = second.unwrap();
        assert_eq!(
            skipped(&second)[2..],
            [
                ("tetris", SkipKind::FileExists),
                ("mario", SkipKind::FileExists)
            ]
        );
        assert!(second.files_failed.is_empty());
    }

    #[test]
    fn clean_names_drop_characters_fat32_refuses_and_clean_destination_wipes_first() {
        let lib = library();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        std::fs::create_dir_all(lib.card.join("Roms/GB")).unwrap();
        std::fs::write(lib.card.join("Roms/GB/Stale.gb"), b"old").unwrap();
        std::fs::write(lib.card.join("Roms/GB/._Tetris.gb"), b"apple").unwrap();

        let options = SyncOptions {
            clean_destination: true,
            use_clean_names: true,
            ..OPTIONS
        };
        sync(&lib, options).0.unwrap();
        let names: Vec<_> = std::fs::read_dir(lib.card.join("Roms/GB"))
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        assert_eq!(names, ["tetris The Game.gb"]);
    }

    #[test]
    fn a_checksum_mismatch_fails_the_file_and_removes_the_copy() {
        let lib = library();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        lib.conn
            .execute("UPDATE roms SET fileCrc32 = 'deadbeef'", [])
            .unwrap();
        let status = sync(&lib, OPTIONS).0.unwrap();
        assert_eq!(status.files_failed.len(), 1);
        assert_eq!(
            status.files_failed[0].error.message,
            "Copy verification failed: checksum mismatch"
        );
        assert!(!lib.card.join("Roms/GB/Tetris.gb").exists());
    }

    #[test]
    fn a_rom_imported_without_a_crc_is_verified_against_its_source() {
        let lib = library();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        lib.conn
            .execute("UPDATE roms SET fileCrc32 = ''", [])
            .unwrap();
        let status = sync(&lib, OPTIONS).0.unwrap();
        assert!(status.files_failed.is_empty(), "{:?}", status.files_failed);
        assert!(lib.card.join("Roms/GB/Tetris.gb").exists());
    }

    #[test]
    fn a_rom_on_a_disconnected_drive_is_skipped_only_when_selected() {
        let lib = library();
        add_rom(&lib, "here", "gb", "Here.gb", r#"["handheld"]"#);
        for (id, tags) in [
            ("offline", r#"["handheld"]"#),
            ("offline-other", r#"["rpg"]"#),
        ] {
            lib.conn
                .execute(
                    "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath, filename, romFilename, size, md5, fileCrc32, verified, tags)
                     VALUES (?1, 1, 1, 'gb', ?1, 'USA', ?2, 'x.gb', 'x.gb', 1, ?1, '0', 0, ?3)",
                    params![id, format!("/Volumes/NoSuchDrive/{id}.gb"), tags],
                )
                .unwrap();
        }
        let status = sync(&lib, OPTIONS).0.unwrap();
        assert_eq!(skipped(&status), [("offline", SkipKind::VolumeUnreachable)]);
        assert_eq!(status.files_processed, 2);
    }

    #[test]
    fn a_cancelled_sync_stops_before_the_next_file() {
        let lib = library();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        let state = SyncState::default();
        let mut cancel_on_copy = |status: &SyncStatus| {
            if status.phase == Phase::Copying {
                state.cancel();
            }
        };
        let error = run(
            &state,
            "sd",
            &["handheld".to_string()],
            OPTIONS,
            || {
                load_source(
                    &lib.conn,
                    "sd",
                    lib.dir.path().to_str().unwrap(),
                    &lib.dir.path().join("home"),
                )
            },
            &mut cancel_on_copy,
        )
        .unwrap_err();
        assert_eq!(error.message, "Sync was cancelled");
        assert!(!lib.card.join("Roms/GB/Tetris.gb").exists());
    }

    #[test]
    fn refuses_a_device_whose_folder_is_gone() {
        let lib = library();
        std::fs::remove_dir(&lib.card).unwrap();
        let (result, events) = sync(&lib, OPTIONS);
        let error = result.unwrap_err();
        assert_eq!(
            error.message,
            format!("Device mount path {} is not accessible", lib.card.display())
        );
        assert_eq!(events.last().unwrap().error.as_ref(), Some(&error));
    }

    #[test]
    fn serializes_like_the_renderer_types() {
        let lib = library();
        add_rom(&lib, "zipped", "gb", "Zipped.txt", r#"["handheld"]"#);
        let status = serde_json::to_value(sync(&lib, OPTIONS).0.unwrap()).unwrap();
        assert_eq!(status["phase"], "done");
        assert_eq!(status["filesSkipped"][0]["reason"], "unsupported_format");
        assert_eq!(
            status["filesSkipped"][0]["rom"]["displayName"],
            "zipped: The Game"
        );
        assert_eq!(status["progressPercent"], 100);
    }

    #[test]
    fn a_sync_to_a_profile_with_save_folders_brings_device_saves_home() {
        let lib = library();
        lib.conn
            .execute("UPDATE devices SET profileId = 'steamdeck'", [])
            .unwrap();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        let save = lib.card.join("Emulation/saves/retroarch/gb/Tetris.srm");
        std::fs::create_dir_all(save.parent().unwrap()).unwrap();
        std::fs::write(&save, b"high score").unwrap();

        let status = sync(&lib, OPTIONS).0.unwrap();
        assert!(lib.card.join("Emulation/roms/gb/Tetris.gb").exists());
        assert_eq!(status.saves.unwrap().to_library, 1);
        assert_eq!(
            std::fs::read(lib.dir.path().join("saves/retroarch/gb/Tetris.srm")).unwrap(),
            b"high score"
        );
    }

    #[test]
    fn multi_disc_games_get_an_m3u_beside_their_discs_under_clean_names_too() {
        let lib = library();
        lib.conn
            .execute("UPDATE devices SET profileId = 'steamdeck'", [])
            .unwrap();
        add_rom(
            &lib,
            "disc2",
            "psx",
            "Legend (USA) (Disc 2).chd",
            r#"["handheld"]"#,
        );
        add_rom(
            &lib,
            "disc1",
            "psx",
            "Legend (USA) (Disc 1).chd",
            r#"["handheld"]"#,
        );
        add_rom(&lib, "single", "psx", "Solo (USA).chd", r#"["handheld"]"#);

        let first = sync(&lib, OPTIONS).0.unwrap();
        assert_eq!(first.playlists.unwrap().written, 1);
        assert_eq!(
            std::fs::read_to_string(lib.card.join("Emulation/roms/psx/Legend (USA).m3u")).unwrap(),
            "Legend (USA) (Disc 1).chd\nLegend (USA) (Disc 2).chd\n"
        );
        assert!(!lib.card.join("Emulation/roms/psx/Solo (USA).m3u").exists());
        assert_eq!(sync(&lib, OPTIONS).0.unwrap().playlists.unwrap().written, 0);

        lib.conn
            .execute(
                "UPDATE roms SET displayName = 'Legend' WHERE id LIKE 'disc%'",
                [],
            )
            .unwrap();
        let clean = SyncOptions {
            clean_destination: true,
            use_clean_names: true,
            ..OPTIONS
        };
        let status = sync(&lib, clean).0.unwrap();
        assert!(status.files_skipped.is_empty(), "{:?}", skipped(&status));
        assert_eq!(
            std::fs::read_to_string(lib.card.join("Emulation/roms/psx/Legend.m3u")).unwrap(),
            "Legend (Disc 1).chd\nLegend (Disc 2).chd\n",
            "discs that share a clean name keep their disc numbers"
        );
    }

    fn deck_with_cover(lib: &Library) {
        lib.conn
            .execute("UPDATE devices SET profileId = 'steamdeck'", [])
            .unwrap();
        add_rom(lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        lib.conn
            .execute("UPDATE roms SET favorite = 1", [])
            .unwrap();
        let cover = lib.dir.path().join("media/gb/covers/Tetris.png");
        std::fs::create_dir_all(cover.parent().unwrap()).unwrap();
        std::fs::write(&cover, b"box art").unwrap();
    }

    #[test]
    fn a_deck_synced_from_another_computer_gets_covers_on_the_card_and_no_gamelists() {
        let lib = library();
        deck_with_cover(&lib);
        let options = SyncOptions {
            use_clean_names: true,
            ..OPTIONS
        };
        let esde = sync(&lib, options).0.unwrap().esde.unwrap();
        assert_eq!(esde.media_copied, 1);
        assert_eq!(esde.gamelists_written, 0);
        assert!(!lib.dir.path().join("home/ES-DE/gamelists").exists());
        assert_eq!(
            std::fs::read(
                lib.card
                    .join("Emulation/tools/downloaded_media/gb/covers/tetris The Game.png")
            )
            .unwrap(),
            b"box art",
            "media is named after the ROM file on the device"
        );
        assert_eq!(sync(&lib, options).0.unwrap().esde.unwrap().media_copied, 0);
    }

    #[test]
    fn es_de_on_the_deck_itself_gets_names_and_favorites_in_its_gamelists() {
        let lib = library();
        deck_with_cover(&lib);
        let home = lib.dir.path().join("home");
        let settings = home.join("ES-DE/settings/es_settings.xml");
        std::fs::create_dir_all(settings.parent().unwrap()).unwrap();
        std::fs::write(
            &settings,
            format!(
                "<string name=\"ROMDirectory\" value=\"{}\" />\n",
                lib.card.join("Emulation/roms").display()
            ),
        )
        .unwrap();
        let gamelist = home.join("ES-DE/gamelists/gb/gamelist.xml");
        std::fs::create_dir_all(gamelist.parent().unwrap()).unwrap();
        std::fs::write(
            &gamelist,
            "<?xml version=\"1.0\"?>\n<gameList>\n\t<game>\n\t\t<path>./Tetris.gb</path>\n\t\t<name>TETRIS</name>\n\t\t<desc>Scraped by ES-DE</desc>\n\t</game>\n\t<game>\n\t\t<path>./Other.gb</path>\n\t\t<name>Other</name>\n\t</game>\n</gameList>\n",
        )
        .unwrap();

        let esde = sync(&lib, OPTIONS).0.unwrap().esde.unwrap();
        assert_eq!(esde.gamelists_written, 1);
        assert_eq!(esde.error, None);
        assert!(home
            .join("ES-DE/downloaded_media/gb/covers/Tetris.png")
            .exists());
        assert_eq!(
            std::fs::read_to_string(&gamelist).unwrap(),
            "<?xml version=\"1.0\"?>\n<gameList>\n\t<game>\n\t\t<path>./Tetris.gb</path>\n\t\t<name>tetris: The Game</name>\n\t\t<desc>Scraped by ES-DE</desc>\n\t\t<favorite>true</favorite>\n\t</game>\n\t<game>\n\t\t<path>./Other.gb</path>\n\t\t<name>Other</name>\n\t</game>\n</gameList>\n"
        );
        let again = sync(&lib, OPTIONS).0.unwrap().esde.unwrap();
        assert_eq!(
            again.gamelists_written, 0,
            "an unchanged gamelist is not rewritten"
        );
    }

    #[test]
    fn an_android_handheld_running_pocketsync_gets_roms_bios_media_gamelists_and_saves() {
        let lib = library();
        lib.conn
            .execute("UPDATE devices SET profileId = 'android-esde'", [])
            .unwrap();
        let tags = r#"["handheld"]"#;
        add_rom(&lib, "tetris", "gb", "Tetris.gb", tags);
        add_rom(&lib, "zelda", "gbc", "Zelda.gbc", tags);
        add_rom(&lib, "emerald", "gba", "Emerald.gba", tags);
        let library_file = |path: &str| lib.dir.path().join(path);
        let card_file = |path: &str| lib.card.join(path);
        for (path, contents) in [
            ("bios/gba_bios.bin", "gba bios"),
            ("bios/SCPH5501.BIN", "psx bios, no psx games"),
            ("media/gb/covers/Tetris.png", "box art"),
        ] {
            std::fs::create_dir_all(library_file(path).parent().unwrap()).unwrap();
            std::fs::write(library_file(path), contents).unwrap();
        }
        for (path, contents) in [
            (
                "ES-DE/settings/es_settings.xml",
                "<string name=\"ROMDirectory\" value=\"\" />\n",
            ),
            ("RetroArch/saves/Gambatte/Tetris.srm", "tetris save"),
            ("RetroArch/saves/Gambatte/Zelda.srm", "zelda save"),
            ("RetroArch/states/mGBA/Emerald.state1", "emerald state"),
        ] {
            std::fs::create_dir_all(card_file(path).parent().unwrap()).unwrap();
            std::fs::write(card_file(path), contents).unwrap();
        }
        let run_sync = || {
            run(
                &SyncState::default(),
                "sd",
                &["handheld".to_string()],
                OPTIONS,
                || load_source(&lib.conn, "sd", lib.dir.path().to_str().unwrap(), &lib.card),
                &mut |_| {},
            )
            .unwrap()
        };

        let status = run_sync();
        assert!(card_file("ROMs/gb/Tetris.gb").exists());
        assert!(card_file("ROMs/gba/Emerald.gba").exists());
        assert_eq!(
            status.bios,
            Some(BiosReport {
                copied: 1,
                error: None
            })
        );
        assert_eq!(
            std::fs::read(card_file("RetroArch/system/gba_bios.bin")).unwrap(),
            b"gba bios"
        );
        assert!(!card_file("RetroArch/system/SCPH5501.BIN").exists());
        let esde = status.esde.unwrap();
        assert_eq!((esde.media_copied, esde.gamelists_written), (1, 3));
        assert!(card_file("ES-DE/downloaded_media/gb/covers/Tetris.png").exists());
        assert!(
            std::fs::read_to_string(card_file("ES-DE/gamelists/gbc/gamelist.xml"))
                .unwrap()
                .contains("<path>./Zelda.gbc</path>")
        );
        assert_eq!(status.saves.unwrap().to_library, 3);
        for (path, contents) in [
            ("saves/retroarch/gb/Tetris.srm", "tetris save"),
            ("saves/retroarch/gbc/Zelda.srm", "zelda save"),
            ("states/retroarch/gba/Emerald.state1", "emerald state"),
        ] {
            assert_eq!(
                std::fs::read_to_string(library_file(path)).unwrap(),
                contents
            );
        }
        assert!(
            !library_file("saves/retroarch/gbc/Tetris.srm").exists(),
            "Game Boy and Game Boy Color share the Gambatte folder, sorted by game"
        );

        let again = run_sync();
        assert_eq!(again.bios, Some(BiosReport::default()));
        let saves = again.saves.unwrap();
        assert_eq!((saves.to_library, saves.to_device), (0, 0));
    }

    #[test]
    fn a_profile_without_es_de_reports_nothing_for_it() {
        let lib = library();
        add_rom(&lib, "tetris", "gb", "Tetris.gb", r#"["handheld"]"#);
        assert_eq!(sync(&lib, OPTIONS).0.unwrap().esde, None);
    }

    #[test]
    fn path_helpers_match_node() {
        assert_eq!(
            join_under(Path::new("/m"), "/Roms/"),
            PathBuf::from("/m/Roms")
        );
        assert_eq!(extname("a.b.gb"), ".gb");
        assert_eq!(extname(".hidden"), "");
        assert_eq!(sanitize_filename("Zelda: A <Link>?"), "Zelda A Link");
    }
}
