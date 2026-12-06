use std::io::Read;
use std::path::Path;

use crate::{storage, systems};

/// Cartridge-sized ROMs are read into memory for RetroAchievements hashing. Anything larger
/// (disc images, Switch cartridges) is hashed from disk and must not be held in memory.
pub const MAX_BUFFERED_ROM_SIZE: u64 = 64 * 1024 * 1024;

const TOO_LARGE: &str = "Please extract ROMs over 64 MB before importing. They are too large to efficiently process from archives.";

/// The one ROM an archive holds. `rom_filename` is the entry's path inside a zip, and the
/// entry's base name inside a 7z.
#[derive(Debug)]
pub struct ArchivedRom {
    pub rom_filename: String,
    pub data: Vec<u8>,
}

/// Why an archive could not be imported. `reason` is what the import result shows.
#[derive(Debug, PartialEq)]
pub struct ArchiveError {
    pub reason: String,
}

fn error(reason: impl ToString) -> ArchiveError {
    ArchiveError {
        reason: reason.to_string(),
    }
}

/// Reads the single ROM in a zip. One ROM per archive keeps each library entry mapped to one
/// file on the device when syncing.
pub fn read_rom_from_zip(
    zip_path: &Path,
    folder_system: Option<&str>,
) -> Result<Option<ArchivedRom>, ArchiveError> {
    let file = storage::open(zip_path).map_err(error)?;
    let mut zip = zip::ZipArchive::new(file).map_err(error)?;
    let mut found: Option<ArchivedRom> = None;
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index).map_err(error)?;
        let name = entry.name().to_string();
        if name.ends_with('/') || systems::classify_rom_file(&name, folder_system).is_none() {
            continue;
        }
        if found.is_some() {
            return Err(error("Found multiple ROM files in zip file."));
        }
        if entry.size() > MAX_BUFFERED_ROM_SIZE {
            return Err(error(TOO_LARGE));
        }
        let mut data = Vec::with_capacity(entry.size() as usize);
        entry.read_to_end(&mut data).map_err(error)?;
        found = Some(ArchivedRom {
            rom_filename: name,
            data,
        });
    }
    Ok(found)
}

pub fn read_rom_from_seven_zip(
    archive_path: &Path,
    folder_system: Option<&str>,
) -> Result<Option<ArchivedRom>, ArchiveError> {
    let mut reader = sevenz_rust2::ArchiveReader::new(
        storage::open(archive_path).map_err(error)?,
        sevenz_rust2::Password::empty(),
    )
    .map_err(error)?;
    let roms: Vec<(String, u64)> = reader
        .archive()
        .files
        .iter()
        .filter(|entry| !entry.is_directory())
        .filter(|entry| systems::classify_rom_file(entry.name(), folder_system).is_some())
        .map(|entry| (entry.name().to_string(), entry.size()))
        .collect();
    let (name, size) = match roms.as_slice() {
        [] => return Ok(None),
        [only] => only.clone(),
        _ => return Err(error("Found multiple ROM files in 7z file.")),
    };
    if size > MAX_BUFFERED_ROM_SIZE {
        return Err(error(TOO_LARGE));
    }
    let data = reader.read_file(&name).map_err(error)?;
    let rom_filename = name.rsplit(['/', '\\']).next().unwrap_or(&name).to_string();
    Ok(Some(ArchivedRom { rom_filename, data }))
}

/// The file names in a zip or 7z, read from its index without extracting anything.
pub fn entry_names(archive_path: &Path) -> Result<Vec<String>, ArchiveError> {
    if systems::extension(&archive_path.to_string_lossy()) == ".7z" {
        let reader = sevenz_rust2::ArchiveReader::new(
            storage::open(archive_path).map_err(error)?,
            sevenz_rust2::Password::empty(),
        )
        .map_err(error)?;
        return Ok(reader
            .archive()
            .files
            .iter()
            .filter(|entry| !entry.is_directory())
            .map(|entry| entry.name().to_string())
            .collect());
    }
    let zip = zip::ZipArchive::new(storage::open(archive_path).map_err(error)?).map_err(error)?;
    Ok(zip
        .file_names()
        .filter(|name| !name.ends_with('/'))
        .map(str::to_string)
        .collect())
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use std::fs::File;
    use std::io::Write;

    pub fn write_zip(path: &Path, entries: &[(&str, &[u8])]) {
        let mut zip = zip::ZipWriter::new(File::create(path).unwrap());
        let options = zip::write::SimpleFileOptions::default();
        for (name, data) in entries {
            zip.start_file(*name, options).unwrap();
            zip.write_all(data).unwrap();
        }
        zip.finish().unwrap();
    }

    #[test]
    fn reads_the_one_rom_in_a_zip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Tetris.zip");
        write_zip(
            &path,
            &[("readme.txt", b"hi"), ("roms/Tetris (World).gb", b"GB")],
        );
        let rom = read_rom_from_zip(&path, None).unwrap().unwrap();
        assert_eq!(rom.rom_filename, "roms/Tetris (World).gb");
        assert_eq!(rom.data, b"GB");
    }

    #[test]
    fn rejects_zips_with_several_roms_and_ignores_zips_without_one() {
        let dir = tempfile::tempdir().unwrap();
        let two = dir.path().join("two.zip");
        write_zip(&two, &[("a.gb", b"a"), ("b.gba", b"b")]);
        assert_eq!(
            read_rom_from_zip(&two, None).unwrap_err().reason,
            "Found multiple ROM files in zip file."
        );
        let none = dir.path().join("none.zip");
        write_zip(&none, &[("notes.txt", b"n")]);
        assert!(read_rom_from_zip(&none, None).unwrap().is_none());
    }

    #[test]
    fn reads_the_one_rom_in_a_7z() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("src");
        std::fs::create_dir_all(source.join("roms")).unwrap();
        std::fs::write(source.join("roms/Mario (USA).nes"), b"NES-DATA").unwrap();
        std::fs::write(source.join("info.txt"), b"x").unwrap();
        let archive = dir.path().join("Mario.7z");
        sevenz_rust2::compress_to_path(&source, &archive).unwrap();
        let rom = read_rom_from_seven_zip(&archive, None).unwrap().unwrap();
        assert_eq!(rom.rom_filename, "Mario (USA).nes");
        assert_eq!(rom.data, b"NES-DATA");
    }
}
