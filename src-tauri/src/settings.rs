use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};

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
const REGIONS: &[&str] = &[
    "USA",
    "Europe",
    "Japan",
    "World",
    "Asia",
    "Korea",
    "China",
    "Australia",
    "Brazil",
    "Canada",
];
const LANGUAGES: &[&str] = &[
    "any", "En", "Ja", "Fr", "De", "Es", "It", "Pt", "Nl", "Sv", "Ko", "Zh",
];

/// The filters a smart collection saves: the library's filter chips, without the search text.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct CollectionFilters {
    systems: Vec<String>,
    regions: Vec<String>,
    achievements: Vec<String>,
    availability: Vec<String>,
}

/// A saved set of library filters that lists whatever games match it now.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SmartCollection {
    id: String,
    name: String,
    filters: CollectionFilters,
}

/// Collections with a blank id or name, or an id seen earlier in the list, are dropped.
fn valid_collections(collections: Vec<SmartCollection>) -> Vec<SmartCollection> {
    let mut seen = std::collections::HashSet::new();
    let mut kept = Vec::new();
    for mut collection in collections {
        collection.name = collection.name.trim().to_string();
        if collection.id.is_empty() || collection.name.is_empty() {
            continue;
        }
        if !seen.insert(collection.id.clone()) {
            continue;
        }
        kept.push(collection);
    }
    kept
}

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
    favorites_only: bool,
    crash_reporting: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    library_path: Option<String>,
    smart_collections: Vec<SmartCollection>,
    preferred_region: String,
    preferred_language: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsUpdate {
    theme: Option<String>,
    style: Option<String>,
    system_order: Option<Vec<String>>,
    library_layout: Option<String>,
    favorites_only: Option<bool>,
    crash_reporting: Option<bool>,
    smart_collections: Option<Vec<SmartCollection>>,
    preferred_region: Option<String>,
    preferred_language: Option<String>,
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
        favorites_only: all.get("favoritesOnly").map(String::as_str) == Some("true"),
        crash_reporting: all.get("crashReporting").map(String::as_str) != Some("false"),
        library_path: all.get("libraryPath").filter(|p| !p.is_empty()).cloned(),
        smart_collections: all
            .get("smartCollections")
            .and_then(|raw| serde_json::from_str(raw).ok())
            .map(valid_collections)
            .unwrap_or_default(),
        preferred_region: one_of(all.get("preferredRegion"), REGIONS)
            .unwrap_or_else(|| "USA".into()),
        preferred_language: one_of(all.get("preferredLanguage"), LANGUAGES)
            .unwrap_or_else(|| "En".into()),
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
    if let Some(enabled) = update.favorites_only {
        next.push(("favoritesOnly", enabled.to_string()));
    }
    if let Some(enabled) = update.crash_reporting {
        next.push(("crashReporting", enabled.to_string()));
    }
    if let Some(collections) = update.smart_collections {
        next.push((
            "smartCollections",
            serde_json::to_string(&valid_collections(collections)).expect("collections serialize"),
        ));
    }
    if let Some(region) = one_of(update.preferred_region.as_ref(), REGIONS) {
        next.push(("preferredRegion", region));
    }
    if let Some(language) = one_of(update.preferred_language.as_ref(), LANGUAGES) {
        next.push(("preferredLanguage", language));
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

/// The master library folder that holds `path`: the folder with a `roms` folder in it, found at
/// `path` or above it. `/Volumes/SSD/Emulation/roms/snes/a.sfc` and `/Volumes/SSD/Emulation` both
/// give `/Volumes/SSD/Emulation`.
pub fn library_folder_of(path: &Path) -> Option<PathBuf> {
    path.ancestors().find_map(|dir| {
        if dir.join("roms").is_dir() {
            return Some(dir.to_path_buf());
        }
        let is_roms = dir
            .file_name()
            .is_some_and(|name| name.eq_ignore_ascii_case("roms"));
        is_roms
            .then(|| dir.parent().map(Path::to_path_buf))
            .flatten()
    })
}

/// Saves the library folder most of `paths` sit in, unless one is saved already, so covers, saves
/// and the scan cache go to the master library rather than the app data folder. A saved folder
/// inside the library, such as its `roms` folder, is moved up to the library folder.
pub fn adopt_library_path<'a>(
    conn: &Connection,
    paths: impl IntoIterator<Item = &'a Path>,
) -> rusqlite::Result<Option<String>> {
    if let Some(saved) = get_value(conn, "libraryPath")?.filter(|path| !path.is_empty()) {
        let Some(folder) = library_folder_of(Path::new(&saved)) else {
            return Ok(None);
        };
        let folder = folder.to_string_lossy().into_owned();
        if folder == saved {
            return Ok(None);
        }
        set_value(conn, "libraryPath", &folder)?;
        return Ok(Some(folder));
    }
    let mut counts: BTreeMap<PathBuf, usize> = BTreeMap::new();
    for path in paths {
        if let Some(folder) = library_folder_of(path) {
            *counts.entry(folder).or_default() += 1;
        }
    }
    let Some((folder, _)) = counts.into_iter().max_by_key(|(_, count)| *count) else {
        return Ok(None);
    };
    let folder = folder.to_string_lossy().into_owned();
    set_value(conn, "libraryPath", &folder)?;
    Ok(Some(folder))
}

/// [`adopt_library_path`] over the imported games, for a library imported before one was saved.
pub fn adopt_library_path_from_roms(conn: &Connection) -> rusqlite::Result<Option<String>> {
    let mut stmt = conn.prepare("SELECT filePath FROM roms")?;
    let files = stmt
        .query_map([], |row| row.get::<_, String>(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    adopt_library_path(conn, files.iter().map(Path::new))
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
    fn saves_smart_collections_and_drops_blank_or_repeated_ones() {
        let (_dir, conn) = conn();
        let collection = |id: &str, name: &str| SmartCollection {
            id: id.into(),
            name: name.into(),
            filters: CollectionFilters {
                systems: vec!["snes".into()],
                ..CollectionFilters::default()
            },
        };
        let saved = update(
            &conn,
            SettingsUpdate {
                smart_collections: Some(vec![
                    collection("a", "  SNES picks "),
                    collection("b", "   "),
                    collection("a", "Again"),
                ]),
                ..SettingsUpdate::default()
            },
        )
        .unwrap();
        assert_eq!(saved.smart_collections, vec![collection("a", "SNES picks")]);
        assert_eq!(
            get(&conn).unwrap().smart_collections,
            saved.smart_collections
        );
    }

    #[test]
    fn defaults_when_nothing_is_saved() {
        let (_dir, conn) = conn();
        let settings = get(&conn).unwrap();
        assert_eq!(settings.theme, "system");
        assert_eq!(settings.style, "default");
        assert!(settings.crash_reporting);
        assert_eq!(settings.library_layout, None);
        assert!(!settings.favorites_only);
        assert_eq!(settings.preferred_region, "USA");
        assert_eq!(settings.preferred_language, "En");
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
                favorites_only: Some(true),
                system_order: Some(vec!["snes".into(), "gba".into()]),
                preferred_region: Some("Japan".into()),
                preferred_language: Some("Klingon".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(saved.style, "synthwave");
        assert_eq!(saved.library_layout, None);
        assert!(!saved.crash_reporting);
        assert!(saved.favorites_only);
        assert_eq!(saved.system_order, Some(vec!["snes".into(), "gba".into()]));
        assert_eq!(saved.preferred_region, "Japan");
        assert_eq!(saved.preferred_language, "En");
        assert_eq!(get(&conn).unwrap(), saved);
    }

    #[test]
    fn adopts_the_folder_above_roms_as_the_library_once() {
        let (dir, conn) = conn();
        let library = dir.path().join("SSD/Emulation");
        std::fs::create_dir_all(library.join("roms/snes")).unwrap();
        let game = library.join("roms/snes/smw.sfc");
        let stray = dir.path().join("Downloads/zelda.sfc");

        assert_eq!(adopt_library_path(&conn, [stray.as_path()]).unwrap(), None);
        assert_eq!(get(&conn).unwrap().library_path, None);

        let expected = library.to_string_lossy().into_owned();
        assert_eq!(
            adopt_library_path(&conn, [stray.as_path(), game.as_path()]).unwrap(),
            Some(expected.clone())
        );
        assert_eq!(get(&conn).unwrap().library_path, Some(expected.clone()));
        assert_eq!(library_folder_of(&library), Some(library.clone()));

        let elsewhere = dir.path().join("Other/roms/gba/a.gba");
        assert_eq!(
            adopt_library_path(&conn, [elsewhere.as_path()]).unwrap(),
            None
        );
        assert_eq!(get(&conn).unwrap().library_path, Some(expected.clone()));

        let roms = library.join("roms").to_string_lossy().into_owned();
        set_value(&conn, "libraryPath", &roms).unwrap();
        assert_eq!(
            adopt_library_path(&conn, []).unwrap(),
            Some(expected.clone())
        );
        assert_eq!(get(&conn).unwrap().library_path, Some(expected));
    }
}
