//! Library backups (a zip holding `romie.db`), restores and resets, plus the zip writer the log
//! export shares.

use std::fs::File;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{Connection, OpenFlags};
use zip::write::SimpleFileOptions;

const DB_FILE: &str = "romie.db";

fn io_err(err: impl std::fmt::Display) -> String {
    err.to_string()
}

/// Today's date as `YYYY-MM-DD` in UTC, for default file names.
pub fn today() -> String {
    let days = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() / 86_400)
        .unwrap_or_default() as i64;
    // Howard Hinnant's civil-from-days.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!("{year:04}-{month:02}-{day:02}")
}

/// Writes `files` (name, path) into a new zip at `zip_path`.
pub fn write_zip(zip_path: &Path, files: &[(String, PathBuf)]) -> Result<(), String> {
    let mut zip = zip::ZipWriter::new(File::create(zip_path).map_err(io_err)?);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    for (name, path) in files {
        zip.start_file(name.as_str(), options).map_err(io_err)?;
        io::copy(&mut File::open(path).map_err(io_err)?, &mut zip).map_err(io_err)?;
    }
    zip.finish().map_err(io_err)?.flush().map_err(io_err)
}

pub fn create_backup_zip(conn: &Connection, zip_path: &Path) -> Result<(), String> {
    let temp = tempfile::Builder::new()
        .prefix("pocketsync-db-backup-")
        .tempdir()
        .map_err(io_err)?;
    let copy = temp.path().join(DB_FILE);
    conn.execute("VACUUM INTO ?1", [copy.to_string_lossy()])
        .map_err(io_err)?;
    write_zip(zip_path, &[(DB_FILE.into(), copy)])
}

fn extract_db(zip_path: &Path, out: &Path) -> Result<(), String> {
    let mut archive =
        zip::ZipArchive::new(File::open(zip_path).map_err(io_err)?).map_err(io_err)?;
    let mut extracted = false;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(io_err)?;
        let is_db = !entry.is_dir() && entry.name().rsplit('/').next() == Some(DB_FILE);
        if !is_db {
            continue;
        }
        if extracted {
            return Err("Backup zip contains multiple romie.db files".into());
        }
        io::copy(&mut entry, &mut File::create(out).map_err(io_err)?).map_err(io_err)?;
        extracted = true;
    }
    if !extracted {
        return Err("Backup zip does not contain romie.db".into());
    }
    Ok(())
}

fn validate_db(path: &Path) -> Result<(), String> {
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|_| "Database file is corrupted".to_string())?;
    let integrity: String = db
        .query_row("PRAGMA integrity_check", [], |row| row.get(0))
        .map_err(|_| "Database file is corrupted".to_string())?;
    if integrity != "ok" {
        return Err("Database file is corrupted".into());
    }
    let has_roms: bool = db
        .query_row(
            "SELECT count(*) > 0 FROM sqlite_master WHERE type = 'table' AND name = 'roms'",
            [],
            |row| row.get(0),
        )
        .map_err(io_err)?;
    if !has_roms {
        return Err("Not a valid Pokketsync database backup".into());
    }
    Ok(())
}

fn sidecar(db_path: &Path, suffix: &str) -> PathBuf {
    let mut name = db_path.as_os_str().to_owned();
    name.push(suffix);
    PathBuf::from(name)
}

fn delete_database_files(db_path: &Path) -> io::Result<()> {
    for suffix in ["", "-wal", "-shm"] {
        match std::fs::remove_file(sidecar(db_path, suffix)) {
            Err(err) if err.kind() != io::ErrorKind::NotFound => return Err(err),
            _ => {}
        }
    }
    Ok(())
}

/// Closes `conn`, runs `change` on the database files, and reopens the database whether or not
/// the change worked, so the app always keeps a usable connection.
fn with_database_closed(
    conn: &mut Connection,
    db_path: &Path,
    change: impl FnOnce() -> Result<(), String>,
) -> Result<(), String> {
    let closed = std::mem::replace(conn, Connection::open_in_memory().map_err(io_err)?);
    closed.close().map_err(|(_, err)| err.to_string())?;
    let result = change();
    *conn = crate::db::open(db_path).map_err(io_err)?;
    result
}

/// Replaces the library with the `romie.db` inside a backup zip, after checking it is a sound
/// Pokketsync database. The current files are moved aside and put back if the copy fails.
pub fn restore_from_zip(
    conn: &mut Connection,
    db_path: &Path,
    zip_path: &Path,
) -> Result<(), String> {
    let temp = tempfile::Builder::new()
        .prefix("pocketsync-db-restore-")
        .tempdir()
        .map_err(io_err)?;
    let extracted = temp.path().join(DB_FILE);
    extract_db(zip_path, &extracted)?;
    validate_db(&extracted)?;

    with_database_closed(conn, db_path, || {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or_default();
        let moves: Vec<(PathBuf, PathBuf)> = ["", "-wal", "-shm"]
            .iter()
            .map(|s| {
                (
                    sidecar(db_path, s),
                    sidecar(db_path, &format!("{s}.bak-{stamp}")),
                )
            })
            .filter(|(from, _)| from.exists())
            .collect();
        for (from, to) in &moves {
            std::fs::rename(from, to).map_err(io_err)?;
        }
        let copied = delete_database_files(db_path)
            .and_then(|()| std::fs::copy(&extracted, db_path).map(|_| ()));
        match copied {
            Ok(()) => {
                for (_, backup) in &moves {
                    let _ = std::fs::remove_file(backup);
                }
                Ok(())
            }
            Err(err) => {
                let _ = delete_database_files(db_path);
                for (original, backup) in &moves {
                    let _ = std::fs::rename(backup, original);
                }
                Err(err.to_string())
            }
        }
    })
}

/// Deletes the library database. Reopening it starts an empty library.
pub fn reset(conn: &mut Connection, db_path: &Path) -> Result<(), String> {
    with_database_closed(conn, db_path, || {
        delete_database_files(db_path).map_err(io_err)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn library() -> (tempfile::TempDir, PathBuf, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("data/romie.db");
        let conn = crate::db::open(&path).unwrap();
        (dir, path, conn)
    }

    fn set(conn: &Connection, value: &str) {
        crate::settings::set_value(conn, "libraryPath", value).unwrap();
    }

    fn get(conn: &Connection) -> Option<String> {
        crate::settings::get_value(conn, "libraryPath").unwrap()
    }

    #[test]
    fn exports_and_restores_a_backup() {
        let (dir, path, mut conn) = library();
        set(&conn, "/before");
        let zip = dir.path().join("backup.zip");
        create_backup_zip(&conn, &zip).unwrap();

        set(&conn, "/after");
        restore_from_zip(&mut conn, &path, &zip).unwrap();

        assert_eq!(get(&conn).as_deref(), Some("/before"));
        assert!(!std::fs::read_dir(dir.path().join("data"))
            .unwrap()
            .any(|e| e.unwrap().file_name().to_string_lossy().contains(".bak-")));
    }

    #[test]
    fn refuses_a_zip_without_a_romie_database_and_keeps_the_library() {
        let (dir, path, mut conn) = library();
        set(&conn, "/kept");
        let other = dir.path().join("notes.txt");
        std::fs::write(&other, "hello").unwrap();
        let zip = dir.path().join("bad.zip");
        write_zip(&zip, &[("notes.txt".into(), other.clone())]).unwrap();
        assert_eq!(
            restore_from_zip(&mut conn, &path, &zip),
            Err("Backup zip does not contain romie.db".into())
        );

        let plain = dir.path().join("romie.db");
        Connection::open(&plain)
            .unwrap()
            .execute_batch("CREATE TABLE notes (x)")
            .unwrap();
        write_zip(&zip, &[("backup/romie.db".into(), plain)]).unwrap();
        assert_eq!(
            restore_from_zip(&mut conn, &path, &zip),
            Err("Not a valid Pokketsync database backup".into())
        );
        assert_eq!(get(&conn).as_deref(), Some("/kept"));
    }

    #[test]
    fn reset_leaves_an_empty_library() {
        let (_dir, path, mut conn) = library();
        set(&conn, "/gone");
        reset(&mut conn, &path).unwrap();
        assert_eq!(get(&conn), None);
    }

    #[test]
    fn formats_today_as_an_iso_date() {
        let today = today();
        assert_eq!(today.len(), 10);
        assert!(today.starts_with("20"));
    }
}
