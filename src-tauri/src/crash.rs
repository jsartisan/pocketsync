//! Sentry crash reporting, gated by the `crashReporting` setting the same way as the Electron build.

use std::path::Path;

use rusqlite::{Connection, OpenFlags, OptionalExtension};

/// Must match `SENTRY_DSN` in `src/sentry.config.ts`; a test keeps them in step.
pub const SENTRY_DSN: &str = "https://fc0b9d6fbe7a083656e37330fa41d02d@o4509907309035520.ingest.us.sentry.io/4509907312574464";

/// Reads the opt-out before the database is migrated. On by default only when we know the user
/// hasn't opted out (no database yet, or never saved); if the read fails it stays off.
pub fn reporting_enabled(db_path: &Path) -> bool {
    if !db_path.exists() {
        return true;
    }
    let read = || -> rusqlite::Result<Option<String>> {
        let db = Connection::open_with_flags(db_path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        db.query_row(
            "SELECT value FROM settings WHERE key = 'crashReporting'",
            [],
            |row| row.get(0),
        )
        .optional()
    };
    match read() {
        Ok(value) => value.as_deref() != Some("false"),
        Err(err) => {
            log::warn!("Could not read crash reporting setting, disabling for this run: {err}");
            false
        }
    }
}

/// Starts Sentry for release builds when the user allows it. Keep the guard alive for the app's life.
pub fn init(enabled: bool) -> Option<sentry::ClientInitGuard> {
    if cfg!(debug_assertions) || !enabled {
        return None;
    }
    Some(sentry::init((
        SENTRY_DSN,
        sentry::ClientOptions {
            release: sentry::release_name!(),
            traces_sample_rate: 1.0,
            ..Default::default()
        },
    )))
}

/// Defines `window.crashReporting` before the renderer's own scripts run, as Electron's preload does.
pub fn init_script(enabled: bool) -> String {
    format!(
        "Object.defineProperty(window, 'crashReporting', {{ value: Object.freeze({{ enabled: {} }}), writable: false }});",
        enabled && !cfg!(debug_assertions)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_dsn_matches_the_renderer_config() {
        let config = include_str!("../../src/sentry.config.ts");
        assert!(config.contains(SENTRY_DSN));
    }

    #[test]
    fn defaults_on_without_a_database_and_respects_an_opt_out() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("romie.db");
        assert!(reporting_enabled(&path));

        let conn = crate::db::open(&path).unwrap();
        assert!(reporting_enabled(&path));
        crate::settings::set_value(&conn, "crashReporting", "false").unwrap();
        assert!(!reporting_enabled(&path));
    }

    #[test]
    fn fails_closed_when_the_database_is_unreadable() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("romie.db");
        std::fs::write(&path, "not a sqlite database").unwrap();
        assert!(!reporting_enabled(&path));
    }
}
