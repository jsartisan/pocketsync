//! Applies an IPS, BPS or UPS patch to a library ROM. The patched game is written next to the
//! original as a new file and added to the library as its own entry; the original stays as it was.

mod formats;

use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension};
use serde::Serialize;

use crate::archive::{self, MAX_BUFFERED_ROM_SIZE};
use crate::{import, storage, systems};

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PatchedRom {
    pub id: String,
    pub display_name: String,
    pub filename: String,
}

struct Original {
    file_path: PathBuf,
    filename: String,
    rom_filename: String,
    system: String,
    display_name: String,
    region: String,
}

/// Errors are worded for the person who picked the patch.
pub fn patch_rom(conn: &Connection, rom_id: &str, patch_path: &Path) -> Result<PatchedRom, String> {
    let original = conn
        .query_row(
            "SELECT filePath, filename, romFilename, system, displayName, region FROM roms WHERE id = ?1",
            [rom_id],
            |row| {
                Ok(Original {
                    file_path: PathBuf::from(row.get::<_, String>(0)?),
                    filename: row.get(1)?,
                    rom_filename: row.get(2)?,
                    system: row.get(3)?,
                    display_name: row.get(4)?,
                    region: row.get(5)?,
                })
            },
        )
        .optional()
        .map_err(|err| err.to_string())?
        .ok_or("That game is no longer in the library.")?;

    let source = read_source(&original)?;
    let patch =
        storage::read(patch_path).map_err(|err| format!("Couldn't read the patch: {err}"))?;
    let patched = formats::apply(&source, &patch).map_err(|err| err.to_string())?;

    let patch_name = file_stem(&patch_path.to_string_lossy());
    let target_path = patched_path(&original, &patch_name);
    let filename = file_name(&target_path);
    if storage::exists(&target_path) {
        return Err(format!("\"{filename}\" is already in that folder."));
    }

    let mut draft = import::draft_for_bytes(&original.system, &target_path, patched.clone())?;
    if !draft.verified {
        draft.display_name = format!("{} ({patch_name})", original.display_name);
    }
    draft.region = original.region;
    let duplicate: Option<String> = conn
        .query_row(
            "SELECT filename FROM roms WHERE md5 = ?1 LIMIT 1",
            [&draft.md5],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| err.to_string())?;
    if let Some(existing) = duplicate {
        return Err(format!(
            "The patched game is already in your library as \"{existing}\"."
        ));
    }

    storage::write_atomically(&target_path, &patched)
        .map_err(|err| format!("Couldn't save the patched game: {err}"))?;
    if let Err(err) = import::add_rom(conn, &draft) {
        let _ = storage::remove_file(&target_path);
        return Err(err.reason);
    }
    let id = conn
        .query_row(
            "SELECT id FROM roms WHERE filePath = ?1",
            [&draft.file_path],
            |row| row.get(0),
        )
        .map_err(|err| err.to_string())?;
    Ok(PatchedRom {
        id,
        display_name: draft.display_name,
        filename,
    })
}

/// The ROM's own bytes. A ROM imported from a zip or 7z has a different file name than its ROM,
/// and its bytes come from inside the archive.
fn read_source(original: &Original) -> Result<Vec<u8>, String> {
    let path = &original.file_path;
    if !storage::exists(path) {
        return Err("The game's file isn't there. Is its drive connected?".into());
    }
    if original.filename != original.rom_filename {
        let system = Some(original.system.as_str());
        let archived = match systems::extension(&original.filename).as_str() {
            ".7z" => archive::read_rom_from_seven_zip(path, system),
            _ => archive::read_rom_from_zip(path, system),
        }
        .map_err(|err| err.reason)?;
        return archived
            .map(|rom| rom.data)
            .ok_or_else(|| "The game's archive has no ROM in it.".into());
    }
    let len = storage::metadata(path).map_err(|err| err.to_string())?.len;
    if len > MAX_BUFFERED_ROM_SIZE {
        return Err("This game is too large to patch.".into());
    }
    storage::read(path).map_err(|err| err.to_string())
}

/// `Game (USA).sfc` patched with `Translation.bps` becomes `Game (USA) [Translation].sfc`.
fn patched_path(original: &Original, patch_name: &str) -> PathBuf {
    let rom = Path::new(&original.rom_filename);
    let extension = rom
        .extension()
        .map(|ext| format!(".{}", ext.to_string_lossy()))
        .unwrap_or_default();
    let name = format!(
        "{} [{patch_name}]{extension}",
        file_stem(&original.rom_filename)
    );
    original
        .file_path
        .parent()
        .map_or_else(|| PathBuf::from(&name), |dir| dir.join(&name))
}

fn file_stem(path: &str) -> String {
    let name = path.rsplit(['/', '\\']).next().unwrap_or(path);
    Path::new(name).file_stem().map_or_else(
        || name.to_string(),
        |stem| stem.to_string_lossy().into_owned(),
    )
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::formats::tests::ups;
    use super::*;
    use crate::archive::tests::write_zip;
    use std::fs;

    struct Library {
        dir: tempfile::TempDir,
        conn: Connection,
    }

    fn library() -> Library {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        Library { dir, conn }
    }

    fn rom_bytes() -> Vec<u8> {
        (0..4096u32).map(|i| (i * 7) as u8).collect()
    }

    fn translated(source: &[u8]) -> Vec<u8> {
        let mut target = source.to_vec();
        target[100..105].copy_from_slice(b"HELLO");
        target
    }

    impl Library {
        fn path(&self, name: &str) -> PathBuf {
            self.dir.path().join(name)
        }

        fn add_loose(&self, name: &str, data: &[u8]) -> String {
            let path = self.path(name);
            fs::write(&path, data).unwrap();
            let draft = import::draft_for_bytes("snes", &path, data.to_vec()).unwrap();
            assert!(import::add_rom(&self.conn, &draft).is_ok());
            self.id_of(&path)
        }

        fn id_of(&self, path: &Path) -> String {
            self.conn
                .query_row(
                    "SELECT id FROM roms WHERE filePath = ?1",
                    [path.to_string_lossy()],
                    |row| row.get(0),
                )
                .unwrap()
        }

        fn row_count(&self) -> i64 {
            self.conn
                .query_row("SELECT COUNT(*) FROM roms", [], |row| row.get(0))
                .unwrap()
        }

        fn write_patch(&self, name: &str, patch: &[u8]) -> PathBuf {
            let path = self.path(name);
            fs::write(&path, patch).unwrap();
            path
        }
    }

    #[test]
    fn adds_the_patched_game_beside_an_untouched_original() {
        let lib = library();
        let source = rom_bytes();
        let id = lib.add_loose("Quest (Japan).sfc", &source);
        let patch = lib.write_patch("English v1.1.ups", &ups(&source, &translated(&source)));

        let patched = patch_rom(&lib.conn, &id, &patch).unwrap();

        assert_eq!(patched.filename, "Quest (Japan) [English v1.1].sfc");
        assert_eq!(patched.display_name, "Quest (English v1.1)");
        let written = lib.path("Quest (Japan) [English v1.1].sfc");
        assert_eq!(fs::read(&written).unwrap(), translated(&source));
        assert_eq!(lib.id_of(&written), patched.id);
        assert_eq!(fs::read(lib.path("Quest (Japan).sfc")).unwrap(), source);
        assert_eq!(lib.row_count(), 2);
        let (system, region): (String, String) = lib
            .conn
            .query_row(
                "SELECT system, region FROM roms WHERE id = ?1",
                [&patched.id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap();
        assert_eq!((system.as_str(), region.as_str()), ("snes", "Japan"));
    }

    #[test]
    fn patches_the_rom_inside_a_zip_into_a_loose_file() {
        let lib = library();
        let source = rom_bytes();
        let zip = lib.path("Quest.zip");
        write_zip(&zip, &[("Quest (Japan).sfc", &source)]);
        let draft = import::RomDraft {
            filename: "Quest.zip".into(),
            rom_filename: "Quest (Japan).sfc".into(),
            ..import::draft_for_bytes("snes", &zip, source.clone()).unwrap()
        };
        assert!(import::add_rom(&lib.conn, &draft).is_ok());
        let patch = lib.write_patch("Eng.ups", &ups(&source, &translated(&source)));

        let patched = patch_rom(&lib.conn, &lib.id_of(&zip), &patch).unwrap();

        assert_eq!(patched.filename, "Quest (Japan) [Eng].sfc");
        assert_eq!(
            fs::read(lib.path("Quest (Japan) [Eng].sfc")).unwrap(),
            translated(&source)
        );
    }

    #[test]
    fn a_refused_patch_writes_nothing() {
        let lib = library();
        let source = rom_bytes();
        let id = lib.add_loose("Quest.sfc", &source);
        let mut other = source.clone();
        other[0] ^= 1;
        let patch = lib.write_patch("Hack.ups", &ups(&other, &translated(&other)));

        let err = patch_rom(&lib.conn, &id, &patch).unwrap_err();

        assert!(err.contains("different version"), "{err}");
        assert!(!lib.path("Quest [Hack].sfc").exists());
        assert_eq!(lib.row_count(), 1);
    }

    #[test]
    fn patching_twice_is_refused_without_touching_the_first_copy() {
        let lib = library();
        let source = rom_bytes();
        let id = lib.add_loose("Quest.sfc", &source);
        let patch = lib.write_patch("Hack.ups", &ups(&source, &translated(&source)));
        patch_rom(&lib.conn, &id, &patch).unwrap();

        let err = patch_rom(&lib.conn, &id, &patch).unwrap_err();

        assert!(err.contains("already in that folder"), "{err}");
        assert_eq!(lib.row_count(), 2);
    }
}
