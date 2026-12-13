use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// A `roms` row as the renderer's `Rom` type expects it. Dates are epoch milliseconds.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rom {
    pub(crate) id: String,
    pub(crate) created_at: i64,
    pub(crate) updated_at: i64,
    pub(crate) system: String,
    pub(crate) display_name: String,
    pub(crate) region: String,
    pub(crate) file_path: String,
    pub(crate) filename: String,
    pub(crate) rom_filename: String,
    pub(crate) size: i64,
    md5: String,
    pub(crate) file_crc32: String,
    pub(crate) ramd5: Option<String>,
    pub(crate) verified: bool,
    pub(crate) tags: Option<Vec<String>>,
    pub(crate) favorite: Option<bool>,
    pub(crate) notes: Option<String>,
    pub(crate) file_path_exists: bool,
    pub(crate) volume_disconnected: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    num_achievements: Option<i64>,
}

fn json_column<T: serde::de::DeserializeOwned>(
    row: &Row,
    index: usize,
) -> rusqlite::Result<Option<T>> {
    let raw: Option<String> = row.get(index)?;
    Ok(raw.and_then(|text| serde_json::from_str(&text).ok()))
}

pub fn list_roms(conn: &Connection) -> rusqlite::Result<Vec<Rom>> {
    let mut stmt = conn.prepare(
        "SELECT id, createdAt, updatedAt, system, displayName, region, filePath, filename, romFilename,
                size, md5, fileCrc32, ramd5, verified, tags, favorite, notes
         FROM roms",
    )?;
    let mut check = AvailabilityCheck::default();
    let rows = stmt.query_map([], |row| {
        let file_path: String = row.get(6)?;
        let availability = check.availability(Path::new(&file_path));
        let ramd5: Option<String> = row.get(12)?;
        let verified: bool = row.get(13)?;
        let num_achievements = ramd5
            .as_deref()
            .filter(|_| verified)
            .map(|hash| crate::gamedb::lookup(hash).map_or(0, |game| game.num_achievements));
        Ok(Rom {
            id: row.get(0)?,
            created_at: row.get(1)?,
            updated_at: row.get(2)?,
            system: row.get(3)?,
            display_name: row.get(4)?,
            region: row.get(5)?,
            filename: row.get(7)?,
            rom_filename: row.get(8)?,
            size: row.get(9)?,
            md5: row.get(10)?,
            file_crc32: row.get(11)?,
            ramd5,
            verified,
            tags: json_column(row, 14)?,
            favorite: row.get(15)?,
            notes: row.get(16)?,
            file_path_exists: availability.exists,
            volume_disconnected: availability.volume_disconnected,
            num_achievements,
            file_path,
        })
    })?;
    rows.collect()
}

#[cfg(test)]
impl Rom {
    pub fn for_test(file_path: &str, system: &str) -> Self {
        let filename = Path::new(file_path)
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default();
        Rom {
            id: filename.clone(),
            created_at: 0,
            updated_at: 0,
            system: system.into(),
            display_name: filename.clone(),
            region: "USA".into(),
            file_path: file_path.into(),
            rom_filename: filename.clone(),
            filename,
            size: 0,
            md5: String::new(),
            file_crc32: String::new(),
            ramd5: None,
            verified: false,
            tags: None,
            favorite: None,
            notes: None,
            file_path_exists: true,
            volume_disconnected: false,
            num_achievements: None,
        }
    }
}

pub struct Availability {
    pub exists: bool,
    pub volume_disconnected: bool,
}

/// The external volume a path lives on.
fn volume_root(path: &Path) -> Option<std::path::PathBuf> {
    let parts: Vec<_> = path
        .components()
        .map(|c| c.as_os_str().to_string_lossy().into_owned())
        .collect();
    if cfg!(windows) {
        return path
            .ancestors()
            .last()
            .map(Path::to_path_buf)
            .filter(|root| root != path);
    }
    let take = match parts.get(1).map(String::as_str) {
        Some("Volumes") | Some("mnt") => 3,
        Some("media") => 4,
        Some("run") if parts.get(2).map(String::as_str) == Some("media") => 5,
        _ => return None,
    };
    (parts.len() >= take).then(|| parts[..take].iter().collect())
}

/// An empty folder on the same device as its parent is a mount point with nothing mounted.
#[cfg(unix)]
fn is_unmounted_mount_point(dir: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;
    let (Ok(own), Some(Ok(parent))) = (dir.metadata(), dir.parent().map(Path::metadata)) else {
        return false;
    };
    own.dev() == parent.dev()
        && dir
            .read_dir()
            .map(|mut entries| entries.next().is_none())
            .unwrap_or(false)
}

#[cfg(not(unix))]
fn is_unmounted_mount_point(_dir: &Path) -> bool {
    false
}

pub fn availability(path: &Path) -> Availability {
    AvailabilityCheck::default().availability(path)
}

/// Checks many paths at once, looking at each folder only once. On a phone a missing drive
/// answers through the folder picker, so asking once per folder instead of once per game keeps
/// the library quick to open with the drive unplugged.
#[derive(Default)]
pub struct AvailabilityCheck {
    folders: HashMap<PathBuf, bool>,
}

impl AvailabilityCheck {
    fn folder_reachable(&mut self, dir: &Path) -> bool {
        if let Some(&reachable) = self.folders.get(dir) {
            return reachable;
        }
        let reachable = crate::storage::metadata(dir).is_ok_and(|meta| meta.is_dir);
        self.folders.insert(dir.to_path_buf(), reachable);
        reachable
    }

    /// A drive Android hides from apps has no mount point to look at, so it counts as unplugged
    /// when no folder on it can be reached. A moved folder on a plugged-in drive leaves its
    /// parents reachable.
    fn removable_volume_gone(&mut self, path: &Path) -> bool {
        crate::storage::on_removable_volume(path)
            && !path
                .ancestors()
                .skip(1)
                .take_while(|dir| crate::storage::on_removable_volume(dir))
                .any(|dir| self.folder_reachable(dir))
    }

    pub fn availability(&mut self, path: &Path) -> Availability {
        let volume_ok = volume_root(path)
            .map(|root| self.folder_reachable(&root) && !is_unmounted_mount_point(&root))
            .unwrap_or(true);
        if !volume_ok || self.removable_volume_gone(path) {
            return Availability {
                exists: false,
                volume_disconnected: true,
            };
        }
        let folder_ok = path.parent().is_none_or(|dir| self.folder_reachable(dir));
        Availability {
            exists: folder_ok && crate::storage::exists(path),
            volume_disconnected: false,
        }
    }
}

/// Gets rid of one file: to the Trash in the app, or a plain delete in tests.
pub type Discard = dyn Fn(&Path) -> std::io::Result<()>;

/// Removes ROMs from the library. With `discard`, each game's files go too: the file itself and,
/// for a `.cue`, `.gdi`, `.ccd` or `.m3u`, the files it names. A game whose files can't all be
/// discarded keeps its row, so it stays in the list, and its ID is returned.
pub fn remove_roms(
    conn: &Connection,
    ids: &[String],
    discard: Option<&Discard>,
) -> rusqlite::Result<Vec<String>> {
    let mut find = conn.prepare("SELECT filePath FROM roms WHERE id = ?1")?;
    let mut delete = conn.prepare("DELETE FROM roms WHERE id = ?1")?;
    let mut kept = Vec::new();
    for id in ids {
        if let Some(discard) = discard {
            let path: Option<String> = find.query_row([id], |row| row.get(0)).optional()?;
            let path = path.filter(|path| !path.is_empty());
            if let Some(err) = path.and_then(|path| discard_game(Path::new(&path), discard).err()) {
                log::error!("Couldn't delete the files of ROM {id}: {err}");
                kept.push(id.clone());
                continue;
            }
        }
        delete.execute([id])?;
    }
    Ok(kept)
}

fn discard_game(path: &Path, discard: &Discard) -> std::io::Result<()> {
    if availability(path).volume_disconnected {
        return Err(std::io::Error::other("the library drive is unplugged"));
    }
    for file in game_files(path) {
        match discard(&file) {
            Err(err) if err.kind() != std::io::ErrorKind::NotFound && file == path => {
                return Err(err)
            }
            Err(err) if err.kind() != std::io::ErrorKind::NotFound => {
                log::warn!("Couldn't delete {}: {err}", file.display())
            }
            _ => {}
        }
    }
    Ok(())
}

/// The game's file and the files its disc descriptors name, members first, so the descriptor goes
/// last. Members outside the descriptor's folder are left alone.
fn game_files(path: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    let mut pending = vec![path.to_path_buf()];
    while let Some(file) = pending.pop() {
        if files.contains(&file) {
            continue;
        }
        let name = file
            .file_name()
            .map(|name| name.to_string_lossy().into_owned());
        let ext = crate::systems::extension(name.as_deref().unwrap_or_default());
        if crate::organize::discs::is_descriptor(&ext) {
            let contents = crate::storage::read(&file)
                .ok()
                .filter(|bytes| bytes.len() <= MAX_DESCRIPTOR_BYTES)
                .map(|bytes| String::from_utf8_lossy(&bytes).into_owned())
                .unwrap_or_default();
            let dir = file.parent().unwrap_or(Path::new(""));
            for member in crate::organize::discs::descriptor_members(
                &ext,
                &contents,
                name.as_deref().unwrap_or_default(),
            ) {
                if member.split('/').any(|part| part == "..") || Path::new(&member).is_absolute() {
                    continue;
                }
                pending.push(dir.join(member));
            }
        }
        files.push(file);
    }
    files.reverse();
    files
}

const MAX_DESCRIPTOR_BYTES: usize = 1024 * 1024;

const TEXT_ROWS_PRUNED: &str = "textRowsPruned";

/// Removes rows that an older import added for text files, such as a `README.md` taken for a
/// Genesis game. Only the rows go; the files stay. Rows whose file can't be read now (a
/// disconnected drive) are kept and checked again at the next launch, until every row was read.
pub fn prune_text_rows(conn: &Connection) -> rusqlite::Result<usize> {
    if crate::settings::get_value(conn, TEXT_ROWS_PRUNED)?.is_some() {
        return Ok(0);
    }
    let rows: Vec<(String, String)> = conn
        .prepare("SELECT id, filePath FROM roms")?
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;
    let mut delete = conn.prepare("DELETE FROM roms WHERE id = ?1")?;
    let mut pruned = 0;
    let mut unread = 0;
    for (id, path) in rows {
        let Some(head) = read_head(Path::new(&path)) else {
            unread += 1;
            continue;
        };
        if crate::import::is_plain_text(&head) {
            delete.execute([&id])?;
            pruned += 1;
        }
    }
    if unread == 0 {
        crate::settings::set_value(conn, TEXT_ROWS_PRUNED, "1")?;
    }
    Ok(pruned)
}

fn read_head(path: &Path) -> Option<Vec<u8>> {
    use std::io::Read;
    let mut head = Vec::with_capacity(1024);
    crate::storage::open(path)
        .ok()?
        .take(1024)
        .read_to_end(&mut head)
        .ok()?;
    Some(head)
}

/// The fields of a ROM the renderer edits. Missing fields keep their value.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RomUpdate {
    display_name: Option<String>,
    tags: Option<Vec<String>>,
    favorite: Option<bool>,
    notes: Option<String>,
}

pub fn update_rom(conn: &Connection, id: &str, update: RomUpdate) -> rusqlite::Result<()> {
    let tags = update
        .tags
        .map(|tags| serde_json::to_string(&tags).expect("tags serialize"));
    conn.execute(
        "UPDATE roms SET displayName = COALESCE(?2, displayName), tags = COALESCE(?3, tags),
                         favorite = COALESCE(?4, favorite), notes = COALESCE(?5, notes), updatedAt = ?6
         WHERE id = ?1",
        rusqlite::params![
            id,
            update.display_name,
            tags,
            update.favorite,
            update.notes,
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map_or(0, |elapsed| elapsed.as_millis() as i64)
        ],
    )?;
    Ok(())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TagStats {
    tag: String,
    rom_count: i64,
    total_size_bytes: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RomStats {
    total_roms: i64,
    total_size_bytes: i64,
    system_counts: BTreeMap<String, i64>,
    tag_stats: BTreeMap<String, TagStats>,
}

pub fn rom_stats(conn: &Connection) -> rusqlite::Result<RomStats> {
    let mut stats = RomStats {
        total_roms: 0,
        total_size_bytes: 0,
        system_counts: BTreeMap::new(),
        tag_stats: BTreeMap::new(),
    };
    let mut stmt = conn.prepare("SELECT system, size, tags FROM roms")?;
    let mut rows = stmt.query([])?;
    while let Some(row) = rows.next()? {
        let system: String = row.get(0)?;
        let size: i64 = row.get(1)?;
        stats.total_roms += 1;
        stats.total_size_bytes += size;
        *stats.system_counts.entry(system).or_default() += 1;
        for tag in json_column::<Vec<String>>(row, 2)?.unwrap_or_default() {
            let entry = stats
                .tag_stats
                .entry(format!("tag:{tag}"))
                .or_insert(TagStats {
                    tag,
                    rom_count: 0,
                    total_size_bytes: 0,
                });
            entry.rom_count += 1;
            entry.total_size_bytes += size;
        }
    }
    Ok(stats)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub(crate) id: String,
    pub(crate) created_at: i64,
    pub(crate) updated_at: i64,
    pub(crate) name: String,
    pub(crate) profile_id: String,
    pub(crate) device_info: Value,
}

pub fn list_devices(conn: &Connection) -> rusqlite::Result<Vec<Device>> {
    let mut stmt =
        conn.prepare("SELECT id, createdAt, updatedAt, name, profileId, deviceInfo FROM devices")?;
    let rows = stmt.query_map([], |row| {
        Ok(Device {
            id: row.get(0)?,
            created_at: row.get(1)?,
            updated_at: row.get(2)?,
            name: row.get(3)?,
            profile_id: row.get(4)?,
            device_info: json_column(row, 5)?.unwrap_or(Value::Null),
        })
    })?;
    rows.collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::params;

    fn seeded() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        let rom_file = dir.path().join("Tetris.gb");
        std::fs::write(&rom_file, b"rom").unwrap();
        let insert = "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath, filename,
                      romFilename, size, md5, fileCrc32, verified, tags) VALUES (?1, 1, 2, ?2, ?3, 'World', ?4, ?5, ?5, ?6, ?1, 'crc', 0, ?7)";
        conn.execute(
            insert,
            params![
                "a",
                "gb",
                "Tetris",
                rom_file.to_str(),
                "Tetris.gb",
                100,
                r#"["handheld"]"#
            ],
        )
        .unwrap();
        conn.execute(
            insert,
            params![
                "b",
                "gb",
                "Gone",
                "/nowhere/Gone.gb",
                "Gone.gb",
                50,
                r#"["handheld","rpg"]"#
            ],
        )
        .unwrap();
        conn.execute(
            insert,
            params![
                "c",
                "snes",
                "Mario",
                "/nowhere/Mario.sfc",
                "Mario.sfc",
                25,
                Option::<String>::None
            ],
        )
        .unwrap();
        (dir, conn)
    }

    fn insert_readme(conn: &Connection, id: &str, path: &Path) {
        conn.execute(
            "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath, filename,
             romFilename, size, md5, fileCrc32, verified) VALUES (?1, 1, 2, 'genesis', 'Readme',
             'Unknown', ?2, 'README.md', 'README.md', 22, ?1, 'crc', 0)",
            params![id, path.to_str()],
        )
        .unwrap();
    }

    fn ids(conn: &Connection) -> Vec<String> {
        list_roms(conn)
            .unwrap()
            .into_iter()
            .map(|rom| rom.id)
            .collect()
    }

    #[test]
    fn prunes_rows_for_text_files_and_keeps_roms_and_unreadable_files() {
        let (dir, conn) = seeded();
        std::fs::write(dir.path().join("Tetris.gb"), b"\x00\x01rom").unwrap();
        let readme = dir.path().join("README.md");
        std::fs::write(&readme, "# Wii U games go here\n").unwrap();
        insert_readme(&conn, "readme", &readme);

        assert_eq!(prune_text_rows(&conn).unwrap(), 1);
        let ids = ids(&conn);
        assert_eq!(ids.len(), 3);
        assert!(!ids.contains(&"readme".to_string()));
        assert!(readme.exists());
    }

    #[test]
    fn prunes_again_at_each_launch_until_every_row_could_be_read() {
        let (dir, conn) = seeded();
        std::fs::write(dir.path().join("Tetris.gb"), b"\x00\x01rom").unwrap();
        let unplugged = dir.path().join("ssd/README.md");
        insert_readme(&conn, "readme", &unplugged);

        assert_eq!(prune_text_rows(&conn).unwrap(), 0);
        assert!(ids(&conn).contains(&"readme".to_string()));

        std::fs::create_dir(dir.path().join("ssd")).unwrap();
        std::fs::write(&unplugged, "# Wii U games go here\n").unwrap();
        assert_eq!(prune_text_rows(&conn).unwrap(), 1);
        assert!(!ids(&conn).contains(&"readme".to_string()));

        conn.execute("DELETE FROM roms WHERE id IN ('b', 'c')", [])
            .unwrap();
        assert_eq!(prune_text_rows(&conn).unwrap(), 0);
        std::fs::write(dir.path().join("Tetris.gb"), b"now text").unwrap();
        assert_eq!(
            prune_text_rows(&conn).unwrap(),
            0,
            "runs once all rows were read"
        );
        assert_eq!(ids(&conn), ["a"]);
    }

    #[test]
    fn lists_roms_with_availability_and_parsed_tags() {
        let (_dir, conn) = seeded();
        let roms = list_roms(&conn).unwrap();
        let tetris = roms.iter().find(|rom| rom.id == "a").unwrap();
        assert!(tetris.file_path_exists);
        assert_eq!(tetris.tags.as_deref(), Some(&["handheld".to_string()][..]));
        let gone = roms.iter().find(|rom| rom.id == "b").unwrap();
        assert!(!gone.file_path_exists);
        assert!(!gone.volume_disconnected);
        let json = serde_json::to_value(tetris).unwrap();
        assert_eq!(json["displayName"], "Tetris");
        assert_eq!(json["createdAt"], 1);
    }

    #[test]
    fn counts_systems_sizes_and_tags() {
        let (_dir, conn) = seeded();
        let stats = rom_stats(&conn).unwrap();
        assert_eq!(stats.total_roms, 3);
        assert_eq!(stats.total_size_bytes, 175);
        assert_eq!(stats.system_counts["gb"], 2);
        assert_eq!(stats.tag_stats["tag:handheld"].rom_count, 2);
        assert_eq!(stats.tag_stats["tag:rpg"].total_size_bytes, 50);
    }

    #[test]
    fn verified_roms_carry_their_achievement_count() {
        let (_dir, conn) = seeded();
        conn.execute(
            "UPDATE roms SET verified = 1, ramd5 = 'b4c6bcd0b0db9d2cc0f47e2fbb86a97b' WHERE id = 'a'",
            [],
        )
        .unwrap();
        conn.execute(
            "UPDATE roms SET ramd5 = 'b4c6bcd0b0db9d2cc0f47e2fbb86a97b' WHERE id = 'b'",
            [],
        )
        .unwrap();
        let json = serde_json::to_value(list_roms(&conn).unwrap()).unwrap();
        let by_id = |id: &str| {
            json.as_array()
                .unwrap()
                .iter()
                .find(|r| r["id"] == id)
                .unwrap()
                .clone()
        };
        assert_eq!(by_id("a")["numAchievements"], 28);
        assert!(by_id("b").get("numAchievements").is_none());
    }

    #[test]
    fn removes_roms_and_optionally_their_files() {
        let (dir, conn) = seeded();
        assert!(remove_roms(&conn, &["b".into(), "c".into()], None)
            .unwrap()
            .is_empty());
        let ids: Vec<String> = list_roms(&conn)
            .unwrap()
            .into_iter()
            .map(|r| r.id)
            .collect();
        assert_eq!(ids, ["a"]);
        remove_roms(
            &conn,
            &["a".into()],
            Some(&|path| std::fs::remove_file(path)),
        )
        .unwrap();
        assert!(list_roms(&conn).unwrap().is_empty());
        assert!(!dir.path().join("Tetris.gb").exists());
    }

    #[test]
    fn a_game_whose_file_cant_be_discarded_stays_in_the_library() {
        let (dir, conn) = seeded();
        let refuse = |_: &Path| Err(std::io::Error::other("drive is read-only"));
        let kept = remove_roms(&conn, &["a".into()], Some(&refuse)).unwrap();
        assert_eq!(kept, ["a"]);
        assert!(list_roms(&conn).unwrap().iter().any(|rom| rom.id == "a"));
        assert!(dir.path().join("Tetris.gb").exists());
    }

    #[test]
    fn a_disc_game_discards_the_tracks_its_cue_names() {
        let dir = tempfile::tempdir().unwrap();
        let cue = dir.path().join("Game.cue");
        std::fs::write(
            &cue,
            "FILE \"Game (Track 1).bin\" BINARY\nFILE \"../Other.bin\" BINARY\n",
        )
        .unwrap();
        std::fs::write(dir.path().join("Game (Track 1).bin"), "x").unwrap();
        assert_eq!(
            game_files(&cue),
            [dir.path().join("Game (Track 1).bin"), cue.clone()]
        );
    }

    #[test]
    fn updates_only_the_fields_given() {
        let (_dir, conn) = seeded();
        let update: RomUpdate =
            serde_json::from_value(serde_json::json!({ "tags": ["rpg"], "favorite": true }))
                .unwrap();
        update_rom(&conn, "a", update).unwrap();
        let rom = list_roms(&conn)
            .unwrap()
            .into_iter()
            .find(|r| r.id == "a")
            .unwrap();
        assert_eq!(rom.tags.as_deref(), Some(&["rpg".to_string()][..]));
        assert_eq!(rom.favorite, Some(true));
        assert_eq!(rom.display_name, "Tetris");
        assert!(rom.updated_at > 2);
    }

    #[test]
    fn a_missing_external_volume_counts_as_disconnected() {
        let missing = availability(Path::new("/Volumes/NoSuchDrive/roms/Tetris.gb"));
        assert!(missing.volume_disconnected);
        assert_eq!(
            volume_root(Path::new("/media/deck/SSD/roms/a.gb")),
            Some("/media/deck/SSD".into())
        );
        assert_eq!(
            volume_root(Path::new("/run/media/deck/SSD/a.gb")),
            Some("/run/media/deck/SSD".into())
        );
        assert_eq!(volume_root(Path::new("/home/deck/a.gb")), None);
    }

    #[test]
    fn a_phone_drive_with_no_reachable_folder_counts_as_unplugged() {
        let unplugged = availability(Path::new("/storage/6864-D0A8/Emulation/roms/psp/Game.iso"));
        assert!(unplugged.volume_disconnected);
        assert!(!unplugged.exists);
    }

    #[test]
    fn a_file_gone_from_a_reachable_folder_is_missing_not_unplugged() {
        let dir = tempfile::tempdir().unwrap();
        let moved = availability(&dir.path().join("roms/gb/Tetris.gb"));
        assert!(!moved.exists);
        assert!(!moved.volume_disconnected);
    }
}
