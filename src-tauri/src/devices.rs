use std::path::Path;

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::api::{now_ms, ApiResult};
use crate::library::{self, Device};
use crate::profiles::{DeviceProfile, SystemMapping};
use crate::systems;

/// The renderer's `StorageDevice`: a drive or folder a device syncs into.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StorageDevice {
    #[serde(rename = "type")]
    pub kind: String,
    pub fs_type: String,
    pub mount: String,
    pub size: u64,
    pub uuid: String,
    pub label: String,
    pub removable: bool,
    pub protocol: String,
}

/// One mounted filesystem as the OS reports it, before it is matched to a removable drive.
pub struct MountedDisk {
    pub device: String,
    pub fs_type: String,
    pub mount: String,
    pub total_bytes: u64,
    pub removable: bool,
}

/// Removable drives with a filesystem, except the drive that holds the library.
pub fn list_storage(library: Option<&Path>) -> Vec<StorageDevice> {
    let disks = sysinfo::Disks::new_with_refreshed_list();
    let mounted = disks.list().iter().map(|disk| MountedDisk {
        device: disk.name().to_string_lossy().into_owned(),
        fs_type: disk.file_system().to_string_lossy().into_owned(),
        mount: disk.mount_point().to_string_lossy().into_owned(),
        total_bytes: disk.total_space(),
        removable: disk.is_removable(),
    });
    removable_storage(mounted, library, &block_device_facts)
}

pub struct BlockFacts {
    pub kind: String,
    pub uuid: Option<String>,
    pub label: Option<String>,
    pub protocol: String,
}

pub fn removable_storage(
    disks: impl IntoIterator<Item = MountedDisk>,
    library: Option<&Path>,
    facts: &dyn Fn(&str) -> BlockFacts,
) -> Vec<StorageDevice> {
    let mut found = Vec::new();
    for disk in disks {
        if !disk.removable {
            continue;
        }
        if library.is_some_and(|library| library.starts_with(&disk.mount)) {
            continue;
        }
        let facts = facts(&disk.device);
        found.push(StorageDevice {
            kind: facts.kind,
            fs_type: disk.fs_type,
            size: disk.total_bytes,
            uuid: facts.uuid.unwrap_or_else(|| disk.device.clone()),
            label: facts
                .label
                .filter(|label| !label.is_empty())
                .unwrap_or_else(|| "Unnamed Device".into()),
            removable: true,
            protocol: facts.protocol,
            mount: disk.mount,
        });
    }
    found
}

/// udev's `/dev/disk/by-*` names escape bytes as `\xNN`.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
fn unescape_udev(name: &str) -> String {
    let mut out = Vec::new();
    let bytes = name.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        let hex = name
            .get(i + 2..i + 4)
            .filter(|_| bytes[i] == b'\\' && bytes.get(i + 1) == Some(&b'x'));
        if let Some(byte) = hex.and_then(|hex| u8::from_str_radix(hex, 16).ok()) {
            out.push(byte);
            i += 4;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// What `lsblk` reports for a block device: partition or disk, filesystem UUID, label, transport.
#[cfg(target_os = "linux")]
fn block_device_facts(device: &str) -> BlockFacts {
    let name = Path::new(device)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    let link_in = |dir: &str| -> Option<String> {
        std::fs::read_dir(dir).ok()?.flatten().find_map(|entry| {
            let target = std::fs::read_link(entry.path()).ok()?;
            (target.file_name()?.to_string_lossy() == name)
                .then(|| unescape_udev(&entry.file_name().to_string_lossy()))
        })
    };
    let sys = Path::new("/sys/class/block").join(&name);
    let sys_path = std::fs::canonicalize(&sys)
        .map(|path| path.to_string_lossy().into_owned())
        .unwrap_or_default();
    let protocol = if sys_path.contains("/usb") {
        "usb"
    } else if sys_path.contains("/mmc") {
        "mmc"
    } else {
        ""
    };
    BlockFacts {
        kind: if sys.join("partition").exists() {
            "part"
        } else {
            "disk"
        }
        .into(),
        uuid: link_in("/dev/disk/by-uuid"),
        label: link_in("/dev/disk/by-label"),
        protocol: protocol.into(),
    }
}

/// macOS and Windows report the volume name as the disk name.
#[cfg(not(target_os = "linux"))]
fn block_device_facts(device: &str) -> BlockFacts {
    BlockFacts {
        kind: "part".into(),
        uuid: None,
        label: Some(device.to_string()),
        protocol: String::new(),
    }
}

pub struct Space {
    pub free_bytes: u64,
    pub total_bytes: u64,
}

pub fn folder_space(folder: &Path) -> std::io::Result<Space> {
    let stats = fs4::statvfs(folder)?;
    Ok(Space {
        free_bytes: stats.available_space(),
        total_bytes: stats.total_space(),
    })
}

/// A folder the user picked, so a device can sync into internal storage such as the Deck's.
pub fn folder_device(folder: &Path) -> std::io::Result<StorageDevice> {
    let Space { total_bytes, .. } = folder_space(folder)?;
    let mount = folder.to_string_lossy().into_owned();
    let label = folder
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| mount.clone());
    Ok(StorageDevice {
        kind: "folder".into(),
        fs_type: String::new(),
        size: total_bytes,
        uuid: format!("folder:{mount}"),
        label,
        removable: false,
        protocol: "local".into(),
        mount,
    })
}

/// The phone's own shared storage, where ES-DE and RetroArch on Android keep their folders, for
/// when Pokketsync runs on the handheld itself.
pub fn this_phone(shared_storage: &Path) -> std::io::Result<StorageDevice> {
    Ok(StorageDevice {
        kind: "phone".into(),
        uuid: "phone".into(),
        label: "This phone".into(),
        ..folder_device(shared_storage)?
    })
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewDevice {
    name: String,
    #[serde(default)]
    profile_id: String,
    device_info: Value,
}

pub fn find(conn: &Connection, id: &str) -> rusqlite::Result<Option<Device>> {
    Ok(library::list_devices(conn)?
        .into_iter()
        .find(|device| device.id == id))
}

pub fn mount_of(device: &Device) -> Option<&str> {
    device
        .device_info
        .get("mount")
        .and_then(Value::as_str)
        .filter(|mount| !mount.is_empty())
}

pub fn create(conn: &Connection, candidate: NewDevice) -> Result<Device, String> {
    let info = &candidate.device_info;
    if info
        .get("mount")
        .and_then(Value::as_str)
        .unwrap_or("")
        .is_empty()
    {
        return Err("No mount path detected.".into());
    }
    if info.get("size").and_then(Value::as_f64).unwrap_or(0.0) <= 0.0 {
        return Err("Invalid device size.".into());
    }
    if candidate.profile_id.is_empty() {
        return Err("Missing device profile.".into());
    }
    let id = uuid::Uuid::new_v4().to_string();
    let now = now_ms();
    conn.execute(
        "INSERT INTO devices (id, createdAt, updatedAt, name, profileId, deviceInfo) VALUES (?1, ?2, ?2, ?3, ?4, ?5)",
        params![id, now, candidate.name, candidate.profile_id, info.to_string()],
    )
    .map_err(|err| err.to_string())?;
    find(conn, &id)
        .map_err(|err| err.to_string())?
        .ok_or_else(|| "The new device was not saved.".into())
}

pub fn remove(conn: &Connection, id: &str, syncing: bool) -> rusqlite::Result<ApiResult<()>> {
    if syncing {
        return Ok(ApiResult::fail(
            format!("Device {id} is syncing"),
            "Wait for the sync to finish before deleting this device.",
        ));
    }
    if conn.execute("DELETE FROM devices WHERE id = ?1", params![id])? == 0 {
        return Ok(ApiResult::fail(
            format!("Device {id} not found"),
            "This device no longer exists.",
        ));
    }
    Ok(ApiResult::ok(()))
}

/// The renderer's `DeviceMountStatus`.
#[derive(Debug, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceMountStatus {
    accessible: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    free_space: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    total_space: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    free_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    total_bytes: Option<u64>,
}

fn gigabytes(bytes: u64) -> String {
    format!("{:.1} GB", bytes as f64 / 1e9)
}

pub fn check_mount(conn: &Connection, id: &str) -> rusqlite::Result<DeviceMountStatus> {
    let device = find(conn, id)?;
    let Some(mount) = device.as_ref().and_then(mount_of) else {
        return Ok(DeviceMountStatus::default());
    };
    let mount = Path::new(mount);
    if !mount.exists() {
        return Ok(DeviceMountStatus::default());
    }
    Ok(match folder_space(mount) {
        Ok(space) => DeviceMountStatus {
            accessible: true,
            free_space: Some(gigabytes(space.free_bytes)),
            total_space: Some(gigabytes(space.total_bytes)),
            free_bytes: Some(space.free_bytes),
            total_bytes: Some(space.total_bytes),
        },
        Err(_) => DeviceMountStatus {
            accessible: true,
            ..Default::default()
        },
    })
}

fn truthy_str<'a>(value: &'a Value, key: &str) -> Option<&'a str> {
    value
        .get(key)
        .and_then(Value::as_str)
        .filter(|text| !text.is_empty())
}

/// Checks an uploaded profile like `romDatabase.addDeviceProfile`. Errors are the user message.
fn validate_profile(candidate: &Value) -> Result<(String, String, Value), String> {
    let required = || "Profile name and ROM base path are required".to_string();
    let name = truthy_str(candidate, "name").ok_or_else(required)?;
    let rom_base_path = truthy_str(candidate, "romBasePath").ok_or_else(required)?;
    let mappings = candidate
        .get("systemMappings")
        .and_then(Value::as_object)
        .ok_or_else(required)?;
    if mappings.is_empty() {
        return Err("At least one system mapping is required".into());
    }
    for (code, mapping) in mappings {
        if systems::get(code).is_none() {
            let valid: Vec<_> = systems::codes().collect();
            return Err(format!(
                "Invalid system code: \"{code}\". Valid codes are: {}",
                valid.join(", ")
            ));
        }
        if truthy_str(mapping, "folderName").is_none() {
            return Err(format!("Missing folderName for system: {code}"));
        }
        let has_formats = mapping
            .get("supportedFormats")
            .and_then(Value::as_array)
            .is_some_and(|formats| !formats.is_empty());
        if !has_formats {
            return Err(format!(
                "At least one file extension is required in supportedFormats for system: {code}"
            ));
        }
    }
    Ok((
        name.to_string(),
        rom_base_path.to_string(),
        Value::Object(mappings.clone()),
    ))
}

/// Saves an uploaded profile file's text as a custom profile.
pub fn add_profile(conn: &Connection, text: &str) -> rusqlite::Result<ApiResult<DeviceProfile>> {
    let candidate: Value = match serde_json::from_str(text) {
        Ok(value) => value,
        Err(err) => {
            return Ok(ApiResult::fail(
                err.to_string(),
                "Invalid file format. Device profiles should be valid JSON.",
            ))
        }
    };
    let (name, rom_base_path, mappings) = match validate_profile(&candidate) {
        Ok(valid) => valid,
        Err(message) => return Ok(ApiResult::fail(message.clone(), message)),
    };
    let taken: bool = conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM device_profiles WHERE lower(name) = lower(?1))",
        params![name],
        |row| row.get(0),
    )?;
    if taken {
        let message = format!(
            "A device profile named \"{name}\" already exists. Please choose a different name."
        );
        return Ok(ApiResult::fail(message.clone(), message));
    }
    let id = uuid::Uuid::new_v4().to_string();
    let now = now_ms();
    conn.execute(
        "INSERT INTO device_profiles (id, createdAt, updatedAt, name, romBasePath, systemMappings, version) VALUES (?1, ?2, ?2, ?3, ?4, ?5, 1)",
        params![id, now, name, rom_base_path, mappings.to_string()],
    )?;
    let system_mappings =
        serde_json::from_value::<std::collections::BTreeMap<String, SystemMapping>>(mappings)
            .unwrap_or_default();
    Ok(ApiResult::ok(DeviceProfile {
        id,
        name,
        rom_base_path,
        bios_base_path: None,
        description: None,
        artwork_config: None,
        system_mappings,
        save_locations: Vec::new(),
        esde: None,
        is_built_in: false,
        version: Some(1),
        created_at: Value::from(now),
        updated_at: Value::from(now),
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn conn() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        (dir, conn)
    }

    fn new_device(mount: &str, size: u64) -> NewDevice {
        serde_json::from_value(serde_json::json!({
            "name": "SD",
            "profileId": "onion-os",
            "deviceInfo": { "mount": mount, "size": size, "uuid": "u", "label": "SD" },
        }))
        .unwrap()
    }

    #[test]
    fn keeps_only_removable_drives_and_names_unlabelled_ones() {
        let disks = vec![
            MountedDisk {
                device: "/dev/sda1".into(),
                fs_type: "ext4".into(),
                mount: "/".into(),
                total_bytes: 10,
                removable: false,
            },
            MountedDisk {
                device: "/dev/sdb1".into(),
                fs_type: "vfat".into(),
                mount: "/media/SD".into(),
                total_bytes: 64,
                removable: true,
            },
        ];
        let facts = |_: &str| BlockFacts {
            kind: "part".into(),
            uuid: Some("ABCD-1234".into()),
            label: None,
            protocol: "usb".into(),
        };
        let found = removable_storage(disks, None, &facts);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].label, "Unnamed Device");
        assert_eq!(found[0].uuid, "ABCD-1234");
        assert_eq!(found[0].size, 64);
        let json = serde_json::to_value(&found[0]).unwrap();
        assert_eq!(json["type"], "part");
        assert_eq!(json["fsType"], "vfat");
    }

    #[test]
    fn leaves_out_the_drive_that_holds_the_library() {
        let disk = |mount: &str| MountedDisk {
            device: mount.into(),
            fs_type: "exfat".into(),
            mount: mount.into(),
            total_bytes: 1000,
            removable: true,
        };
        let disks = vec![
            disk("/Volumes/Pawan's SSD"),
            disk("/Volumes/Pawan's SSD 2"),
            disk("/Volumes/SD"),
        ];
        let facts = |device: &str| BlockFacts {
            kind: "part".into(),
            uuid: None,
            label: Some(device.into()),
            protocol: String::new(),
        };
        let library = Path::new("/Volumes/Pawan's SSD/Emulation");
        let mounts: Vec<String> = removable_storage(disks, Some(library), &facts)
            .into_iter()
            .map(|found| found.mount)
            .collect();
        assert_eq!(mounts, ["/Volumes/Pawan's SSD 2", "/Volumes/SD"]);
    }

    #[test]
    fn decodes_udev_label_escapes() {
        assert_eq!(unescape_udev(r"MY\x20SD"), "MY SD");
        assert_eq!(unescape_udev("PLAIN"), "PLAIN");
    }

    #[test]
    fn a_picked_folder_becomes_a_local_storage_device() {
        let dir = tempfile::tempdir().unwrap();
        let device = folder_device(dir.path()).unwrap();
        assert_eq!(device.kind, "folder");
        assert_eq!(device.uuid, format!("folder:{}", dir.path().display()));
        assert_eq!(
            device.label,
            dir.path().file_name().unwrap().to_string_lossy()
        );
        assert!(device.size > 0);
        assert_eq!(device.protocol, "local");
    }

    #[test]
    fn creates_lists_and_removes_a_device() {
        let (dir, conn) = conn();
        let mount = dir.path().to_string_lossy().into_owned();
        let device = create(&conn, new_device(&mount, 100)).unwrap();
        assert_eq!(device.name, "SD");
        assert_eq!(library::list_devices(&conn).unwrap().len(), 1);

        assert_eq!(
            remove(&conn, &device.id, true).unwrap(),
            ApiResult::fail(
                format!("Device {} is syncing", device.id),
                "Wait for the sync to finish before deleting this device."
            )
        );
        assert_eq!(remove(&conn, &device.id, false).unwrap(), ApiResult::ok(()));
        assert!(matches!(
            remove(&conn, &device.id, false).unwrap(),
            ApiResult::Failure { user_message, .. } if user_message == "This device no longer exists."
        ));
    }

    #[test]
    fn refuses_devices_without_a_mount_or_size() {
        let (_dir, conn) = conn();
        assert_eq!(
            create(&conn, new_device("", 1)).unwrap_err(),
            "No mount path detected."
        );
        assert_eq!(
            create(&conn, new_device("/x", 0)).unwrap_err(),
            "Invalid device size."
        );
    }

    #[test]
    fn reports_free_space_for_a_reachable_mount_only() {
        let (dir, conn) = conn();
        let mount = dir.path().join("card");
        std::fs::create_dir(&mount).unwrap();
        let device = create(&conn, new_device(&mount.to_string_lossy(), 100)).unwrap();

        let status = check_mount(&conn, &device.id).unwrap();
        assert!(status.accessible);
        assert!(status.total_bytes.unwrap() > 0);
        assert!(status.free_space.unwrap().ends_with(" GB"));

        std::fs::remove_dir(&mount).unwrap();
        assert_eq!(
            check_mount(&conn, &device.id).unwrap(),
            DeviceMountStatus::default()
        );
        assert_eq!(
            check_mount(&conn, "nope").unwrap(),
            DeviceMountStatus::default()
        );
    }

    #[test]
    fn formats_space_in_gigabytes() {
        assert_eq!(gigabytes(63_864_000_000), "63.9 GB");
    }

    fn upload(conn: &Connection, text: &str) -> ApiResult<DeviceProfile> {
        add_profile(conn, text).unwrap()
    }

    fn user_message<T>(result: ApiResult<T>) -> String {
        match result {
            ApiResult::Failure { user_message, .. } => user_message,
            ApiResult::Success { .. } => panic!("expected a failure"),
        }
    }

    #[test]
    fn saves_a_valid_uploaded_profile_once() {
        let (_dir, conn) = conn();
        let text = r#"{"name":"Mini","romBasePath":"/Roms/","systemMappings":{"gb":{"folderName":"GB","supportedFormats":[".gb"]}}}"#;
        let ApiResult::Success { data, .. } = upload(&conn, text) else {
            panic!("expected the profile to save");
        };
        assert_eq!(data.name, "Mini");
        assert!(crate::profiles::list(&conn)
            .unwrap()
            .iter()
            .any(|p| p.id == data.id));
        assert_eq!(
            user_message(upload(&conn, &text.replace("Mini", "MINI"))),
            "A device profile named \"MINI\" already exists. Please choose a different name."
        );
    }

    #[test]
    fn explains_what_is_wrong_with_an_uploaded_profile() {
        let (_dir, conn) = conn();
        assert_eq!(
            user_message(upload(&conn, "{nope")),
            "Invalid file format. Device profiles should be valid JSON."
        );
        assert_eq!(
            user_message(upload(&conn, r#"{"name":"A"}"#)),
            "Profile name and ROM base path are required"
        );
        assert_eq!(
            user_message(upload(
                &conn,
                r#"{"name":"A","romBasePath":"/","systemMappings":{}}"#
            )),
            "At least one system mapping is required"
        );
        assert!(user_message(upload(
            &conn,
            r#"{"name":"A","romBasePath":"/","systemMappings":{"zx":{"folderName":"Z","supportedFormats":[".z"]}}}"#
        ))
        .starts_with("Invalid system code: \"zx\". Valid codes are: nes, snes"));
        assert_eq!(
            user_message(upload(
                &conn,
                r#"{"name":"A","romBasePath":"/","systemMappings":{"gb":{"folderName":"GB","supportedFormats":[]}}}"#
            )),
            "At least one file extension is required in supportedFormats for system: gb"
        );
    }
}
