use std::collections::BTreeMap;
use std::path::Path;

use rusqlite::{Connection, Row};
use serde::Serialize;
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
    ramd5: Option<String>,
    pub(crate) verified: bool,
    pub(crate) tags: Option<Vec<String>>,
    pub(crate) favorite: Option<bool>,
    pub(crate) notes: Option<String>,
    pub(crate) file_path_exists: bool,
    pub(crate) volume_disconnected: bool,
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
    let rows = stmt.query_map([], |row| {
        let file_path: String = row.get(6)?;
        let availability = availability(Path::new(&file_path));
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
            ramd5: row.get(12)?,
            verified: row.get(13)?,
            tags: json_column(row, 14)?,
            favorite: row.get(15)?,
            notes: row.get(16)?,
            file_path_exists: availability.exists,
            volume_disconnected: availability.volume_disconnected,
            file_path,
        })
    })?;
    rows.collect()
}

pub(crate) struct Availability {
    pub(crate) exists: bool,
    pub(crate) volume_disconnected: bool,
}

/// The external volume a path lives on, matching the Electron build's `getVolumeRoot`.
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

pub(crate) fn availability(path: &Path) -> Availability {
    let volume_ok = volume_root(path)
        .map(|root| root.exists() && !is_unmounted_mount_point(&root))
        .unwrap_or(true);
    if !volume_ok {
        return Availability {
            exists: false,
            volume_disconnected: true,
        };
    }
    Availability {
        exists: path.exists(),
        volume_disconnected: false,
    }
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
}
