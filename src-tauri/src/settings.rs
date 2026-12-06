use std::collections::HashMap;

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

const STYLES: &[&str] = &[
    "default",
    "pixel",
    "flat",
    "crt",
    "synthwave",
    "lcd",
    "deck",
    "neon-split",
    "wave",
];
const LAYOUTS: &[&str] = &["list", "grid", "details"];
const THEMES: &[&str] = &["light", "dark", "system"];

/// The renderer's `AppSettings`, read from the key/value `settings` table.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    theme: String,
    style: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    system_order: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    library_layout: Option<String>,
    crash_reporting: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    library_path: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsUpdate {
    theme: Option<String>,
    style: Option<String>,
    system_order: Option<Vec<String>>,
    library_layout: Option<String>,
    crash_reporting: Option<bool>,
}

fn one_of(value: Option<&String>, allowed: &[&str]) -> Option<String> {
    value.filter(|v| allowed.contains(&v.as_str())).cloned()
}

pub fn get(conn: &Connection) -> rusqlite::Result<AppSettings> {
    let mut stmt = conn.prepare("SELECT key, value FROM settings")?;
    let all: HashMap<String, String> = stmt
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;

    Ok(AppSettings {
        theme: one_of(all.get("theme"), THEMES).unwrap_or_else(|| "system".into()),
        style: one_of(all.get("style"), STYLES).unwrap_or_else(|| "default".into()),
        system_order: all
            .get("systemOrder")
            .and_then(|raw| serde_json::from_str(raw).ok()),
        library_layout: one_of(all.get("libraryLayout"), LAYOUTS),
        crash_reporting: all.get("crashReporting").map(String::as_str) != Some("false"),
        library_path: all.get("libraryPath").filter(|p| !p.is_empty()).cloned(),
    })
}

pub fn update(conn: &Connection, update: SettingsUpdate) -> rusqlite::Result<AppSettings> {
    let mut next: Vec<(&str, String)> = Vec::new();
    if let Some(theme) = one_of(update.theme.as_ref(), THEMES) {
        next.push(("theme", theme));
    }
    if let Some(style) = one_of(update.style.as_ref(), STYLES) {
        next.push(("style", style));
    }
    if let Some(order) = update.system_order {
        next.push((
            "systemOrder",
            serde_json::to_string(&order).expect("strings serialize"),
        ));
    }
    if let Some(layout) = one_of(update.library_layout.as_ref(), LAYOUTS) {
        next.push(("libraryLayout", layout));
    }
    if let Some(enabled) = update.crash_reporting {
        next.push(("crashReporting", enabled.to_string()));
    }
    for (key, value) in next {
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
    }
    get(conn)
}

pub fn get_value(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
        row.get(0)
    })
    .optional()
}

pub fn set_value(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

pub fn remove_value(conn: &Connection, key: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM settings WHERE key = ?1", [key])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn conn() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        (dir, conn)
    }

    #[test]
    fn defaults_when_nothing_is_saved() {
        let (_dir, conn) = conn();
        let settings = get(&conn).unwrap();
        assert_eq!(settings.theme, "system");
        assert_eq!(settings.style, "default");
        assert!(settings.crash_reporting);
        assert_eq!(settings.library_layout, None);
    }

    #[test]
    fn saves_valid_values_and_ignores_unknown_ones() {
        let (_dir, conn) = conn();
        let saved = update(
            &conn,
            SettingsUpdate {
                style: Some("synthwave".into()),
                library_layout: Some("mosaic".into()),
                crash_reporting: Some(false),
                system_order: Some(vec!["snes".into(), "gba".into()]),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(saved.style, "synthwave");
        assert_eq!(saved.library_layout, None);
        assert!(!saved.crash_reporting);
        assert_eq!(saved.system_order, Some(vec!["snes".into(), "gba".into()]));
        assert_eq!(get(&conn).unwrap(), saved);
    }
}
