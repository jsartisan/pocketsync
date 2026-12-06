use std::path::Path;

use rusqlite::{params, Connection};
use sha2::{Digest, Sha256};

pub struct Migration {
    #[allow(dead_code)]
    pub tag: &'static str,
    pub created_at: i64,
    pub sql: &'static str,
}

include!(concat!(env!("OUT_DIR"), "/migrations.rs"));

/// Opens the library database with the same pragmas as the Electron build and brings its schema up to date.
pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|err| {
            rusqlite::Error::InvalidPath(format!("{}: {err}", dir.display()).into())
        })?;
    }
    let mut conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    migrate(&mut conn)?;
    Ok(conn)
}

/// Applies pending migrations the way drizzle-orm's SQLite migrator does, recording each in
/// `__drizzle_migrations`, so a database stays valid for both the Electron and Tauri builds.
pub fn migrate(conn: &mut Connection) -> rusqlite::Result<()> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS __drizzle_migrations (id INTEGER PRIMARY KEY, hash text NOT NULL, created_at numeric)",
        [],
    )?;
    let last_applied: Option<i64> = conn
        .query_row(
            "SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .or_else(|err| match err {
            rusqlite::Error::QueryReturnedNoRows => Ok(None),
            err => Err(err),
        })?;

    let tx = conn.transaction()?;
    for migration in MIGRATIONS {
        if last_applied.is_some_and(|last| last >= migration.created_at) {
            continue;
        }
        for statement in migration.sql.split("--> statement-breakpoint") {
            if !statement.trim().is_empty() {
                tx.execute_batch(statement)?;
            }
        }
        let hash: String = Sha256::digest(migration.sql.as_bytes())
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        tx.execute(
            "INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?1, ?2)",
            params![hash, migration.created_at],
        )?;
    }
    tx.commit()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn table_names(conn: &Connection) -> Vec<String> {
        let mut stmt = conn
            .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
            .unwrap();
        stmt.query_map([], |row| row.get(0))
            .unwrap()
            .map(Result::unwrap)
            .collect()
    }

    #[test]
    fn creates_the_schema_on_an_empty_database() {
        let dir = tempfile::tempdir().unwrap();
        let conn = open(&dir.path().join("romie.db")).unwrap();
        assert_eq!(
            table_names(&conn),
            [
                "__drizzle_migrations",
                "device_profiles",
                "devices",
                "metadata",
                "roms",
                "settings"
            ]
        );
    }

    #[test]
    fn opening_twice_applies_nothing_new() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("romie.db");
        drop(open(&path).unwrap());
        let conn = open(&path).unwrap();
        let applied: i64 = conn
            .query_row("SELECT count(*) FROM __drizzle_migrations", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(applied, MIGRATIONS.len() as i64);
    }
}
