use std::collections::BTreeMap;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// Built-in profiles ship as the JSON files in `app/packages/device-profiles/profiles/`, which the
/// renderer reads too.
const BUILT_IN: &[&str] = &[
    include_str!("../../app/packages/device-profiles/profiles/android-esde.json"),
    include_str!("../../app/packages/device-profiles/profiles/knulli.json"),
    include_str!("../../app/packages/device-profiles/profiles/muos.json"),
    include_str!("../../app/packages/device-profiles/profiles/onion-os.json"),
    include_str!("../../app/packages/device-profiles/profiles/retroarch.json"),
    include_str!("../../app/packages/device-profiles/profiles/steamdeck.json"),
];

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemMapping {
    pub(crate) folder_name: String,
    pub(crate) supported_formats: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) emulators: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) special_requirements: Option<String>,
    /// What `{saveFolder}` in a save location stands for, such as the folder RetroArch names
    /// after the core it runs the system with. Systems without one have no saves there.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) save_folder: Option<String>,
}

/// A device profile as the renderer's `DeviceProfile` type expects it. Built-in files carry ISO
/// dates and database rows carry epoch milliseconds; the renderer's `Date` accepts both.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceProfile {
    pub id: String,
    pub name: String,
    pub(crate) rom_base_path: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) bios_base_path: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) description: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) artwork_config: Option<Value>,
    pub(crate) system_mappings: BTreeMap<String, SystemMapping>,
    /// Where the device's emulators keep saves and states, which sync both ways with the library.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) save_locations: Vec<crate::saves::SaveLocation>,
    /// Set when the device runs ES-DE, which then gets the library's media and gamelists.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) esde: Option<crate::esde::EsdeConfig>,
    #[serde(default)]
    pub(crate) is_built_in: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) version: Option<i64>,
    pub(crate) created_at: Value,
    pub(crate) updated_at: Value,
}

pub fn built_in() -> Vec<DeviceProfile> {
    BUILT_IN
        .iter()
        .map(|file| serde_json::from_str(file).expect("built-in profile files are valid"))
        .collect()
}

fn custom(conn: &Connection) -> rusqlite::Result<Vec<DeviceProfile>> {
    let mut stmt = conn.prepare(
        "SELECT id, createdAt, updatedAt, name, romBasePath, systemMappings, version FROM device_profiles",
    )?;
    let rows = stmt.query_map([], |row| {
        let mappings: String = row.get(5)?;
        Ok(DeviceProfile {
            id: row.get(0)?,
            created_at: Value::from(row.get::<_, i64>(1)?),
            updated_at: Value::from(row.get::<_, i64>(2)?),
            name: row.get(3)?,
            rom_base_path: row.get(4)?,
            system_mappings: serde_json::from_str(&mappings).unwrap_or_default(),
            version: row.get(6)?,
            bios_base_path: None,
            description: None,
            artwork_config: None,
            save_locations: Vec::new(),
            esde: None,
            is_built_in: false,
        })
    })?;
    rows.collect()
}

/// Built-in and saved custom profiles, sorted by name.
pub fn list(conn: &Connection) -> rusqlite::Result<Vec<DeviceProfile>> {
    let mut profiles = built_in();
    profiles.extend(custom(conn)?);
    profiles.sort_by_key(|profile| profile.name.to_lowercase());
    Ok(profiles)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::params;

    #[test]
    fn every_built_in_file_parses() {
        let ids: Vec<_> = built_in().into_iter().map(|p| p.id).collect();
        assert_eq!(
            ids,
            [
                "android-esde",
                "knulli",
                "muos",
                "onion-os",
                "retroarch",
                "steamdeck"
            ]
        );
    }

    #[test]
    fn lists_custom_profiles_beside_built_in_ones() {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        conn.execute(
            "INSERT INTO device_profiles (id, createdAt, updatedAt, name, romBasePath, systemMappings) VALUES ('mine', 5, 5, 'A custom', '/Games/', ?1)",
            params![r#"{"gb":{"folderName":"GB","supportedFormats":[".gb"]}}"#],
        )
        .unwrap();
        let profiles = list(&conn).unwrap();
        assert_eq!(profiles[0].name, "A custom");
        assert_eq!(profiles[0].system_mappings["gb"].folder_name, "GB");
        assert_eq!(profiles.len(), 7);
        let json = serde_json::to_value(&profiles[0]).unwrap();
        assert_eq!(json["romBasePath"], "/Games/");
        assert_eq!(json["isBuiltIn"], false);
    }
}
