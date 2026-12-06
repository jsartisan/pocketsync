//! Two-way sync of saves and save states between the library and a device. Each side keeps
//! the copy the other side changed, and a file changed on both sides since the last sync is a
//! conflict that waits for the user. What both sides agreed on last time is kept on the device.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};

use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::devices;
use crate::emulators::catalog::EmulatorId;
use crate::emulators::launch::LibraryLayout;
use crate::library;
use crate::profiles::{self, DeviceProfile};
use crate::storage;
use crate::sync::{crc32_of, join_under, sanitize_filename};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SaveKind {
    Saves,
    States,
}

impl SaveKind {
    fn as_str(self) -> &'static str {
        match self {
            SaveKind::Saves => "saves",
            SaveKind::States => "states",
        }
    }
}

/// Where one emulator keeps saves or states on a device, as a device profile declares it.
/// `{folderName}` stands for the system's ROM folder name in that profile.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveLocation {
    pub emulator: EmulatorId,
    pub kind: SaveKind,
    pub path: String,
}

/// One system's save or state folder, in the library and on the device.
#[derive(Debug, Clone, PartialEq)]
pub struct SaveFolder {
    /// The folder's path inside the library's Emulation folder, such as `saves/retroarch/gba`.
    key: String,
    library: PathBuf,
    device: PathBuf,
    /// Set when other systems share the device folder, as Game Boy and Game Boy Color share
    /// RetroArch's Gambatte folder: the names of this system's games, whose files are the only
    /// device files that belong here.
    games: Option<BTreeSet<String>>,
}

impl SaveFolder {
    fn holds_on_device(&self, relative: &str) -> bool {
        let Some(games) = &self.games else {
            return true;
        };
        let name = relative.split('/').next().unwrap_or(relative);
        games.iter().any(|game| {
            name.strip_prefix(game.as_str())
                .is_some_and(|rest| rest.is_empty() || rest.starts_with('.'))
        })
    }
}

/// Each system's save folders on the device, for the systems the profile gives a folder in
/// every location. `roms` names the games, which tell apart systems that share a device folder.
pub fn folders(
    profile: &DeviceProfile,
    library_root: &str,
    mount: &Path,
    roms: &[library::Rom],
) -> Vec<SaveFolder> {
    let layout = LibraryLayout::new(library_root);
    let mut found = Vec::new();
    for location in &profile.save_locations {
        for (system, mapping) in &profile.system_mappings {
            let device = location.path.replace("{folderName}", &mapping.folder_name);
            let device = match (&mapping.save_folder, device.contains("{saveFolder}")) {
                (Some(folder), true) => device.replace("{saveFolder}", folder),
                (None, true) => continue,
                (_, false) => device,
            };
            let library = match location.kind {
                SaveKind::Saves => layout.saves(location.emulator, system),
                SaveKind::States => layout.states(location.emulator, system),
            };
            found.push((
                system.as_str(),
                SaveFolder {
                    key: format!(
                        "{}/{}/{system}",
                        location.kind.as_str(),
                        location.emulator.as_str()
                    ),
                    library: PathBuf::from(library),
                    device: join_under(mount, &device),
                    games: None,
                },
            ));
        }
    }
    let mut systems_per_device: BTreeMap<PathBuf, usize> = BTreeMap::new();
    for (_, folder) in &found {
        *systems_per_device.entry(folder.device.clone()).or_default() += 1;
    }
    found
        .into_iter()
        .map(|(system, mut folder)| {
            if systems_per_device[&folder.device] > 1 {
                folder.games = Some(game_names(roms, system));
            }
            folder
        })
        .collect()
}

/// The names a system's games can have on a device, which emulators name saves after: the
/// library file's name and the clean name, each without its extension.
fn game_names(roms: &[library::Rom], system: &str) -> BTreeSet<String> {
    let mut names = BTreeSet::new();
    for rom in roms {
        if rom.system != system {
            continue;
        }
        let stem = Path::new(&rom.file_path)
            .file_stem()
            .map(|stem| stem.to_string_lossy().into_owned())
            .unwrap_or_default();
        for name in [stem.as_str(), rom.display_name.as_str()] {
            let name = sanitize_filename(name);
            if !name.is_empty() {
                names.insert(name);
            }
        }
    }
    names
}

/// What both sides held after the last sync, by file key, as `<crc32>-<size>`.
#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Manifest {
    files: BTreeMap<String, String>,
}

fn manifest_path(mount: &Path) -> PathBuf {
    mount.join(".pocketsync").join("saves.json")
}

pub fn read_manifest(mount: &Path) -> Manifest {
    fs::read(manifest_path(mount))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn write_manifest(mount: &Path, manifest: &Manifest) -> std::io::Result<()> {
    let path = manifest_path(mount);
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    fs::write(path, serde_json::to_vec_pretty(manifest)?)
}

fn fingerprint(path: &Path) -> std::io::Result<Option<String>> {
    match storage::metadata(path) {
        Ok(meta) if meta.is_file => Ok(Some(format!(
            "{}-{}",
            crc32_of(storage::open(path)?)?,
            meta.len
        ))),
        Ok(_) => Ok(None),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(err),
    }
}

/// Which way a file goes. A file deleted on one side comes back from the other, so a sync
/// never loses a save.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Step {
    InSync,
    ToDevice,
    ToLibrary,
    Conflict,
}

pub fn decide(library: Option<&str>, device: Option<&str>, last: Option<&str>) -> Step {
    match (library, device) {
        _ if library == device => Step::InSync,
        (Some(_), None) => Step::ToDevice,
        (None, Some(_)) => Step::ToLibrary,
        _ if device == last => Step::ToDevice,
        _ if library == last => Step::ToLibrary,
        _ => Step::Conflict,
    }
}

/// Every file name under `dir`, as `/`-joined paths relative to it. Hidden files are left out:
/// `.DS_Store`, AppleDouble `._*` files and partial copies. The library may be a USB drive that
/// Android reaches only through the folder picker, so this goes through `storage`.
fn relative_files(dir: &Path, prefix: &str, found: &mut BTreeSet<String>) {
    let Ok(names) = storage::read_dir_names(dir) else {
        return;
    };
    for name in names {
        if name.starts_with('.') {
            continue;
        }
        let path = dir.join(&name);
        let relative = if prefix.is_empty() {
            name
        } else {
            format!("{prefix}/{name}")
        };
        match storage::metadata(&path) {
            Ok(meta) if meta.is_dir => relative_files(&path, &relative, found),
            Ok(meta) if meta.is_file => {
                found.insert(relative);
            }
            _ => {}
        }
    }
}

fn under(base: &Path, relative: &str) -> PathBuf {
    let mut path = base.to_path_buf();
    path.extend(relative.split('/'));
    path
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SaveCopy {
    pub size: u64,
    /// Milliseconds since the epoch.
    pub modified: Option<i64>,
}

fn describe(path: &Path) -> Option<SaveCopy> {
    let Ok(meta) = fs::metadata(path) else {
        return storage::metadata(path).ok().map(|meta| SaveCopy {
            size: meta.len,
            modified: None,
        });
    };
    let modified = meta
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|age| age.as_millis() as i64);
    Some(SaveCopy {
        size: meta.len(),
        modified,
    })
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SaveConflict {
    /// The file's path inside the library's Emulation folder, which names it to `resolve`.
    pub key: String,
    pub library: Option<SaveCopy>,
    pub device: Option<SaveCopy>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct SaveFailure {
    pub key: String,
    pub message: String,
}

/// What a save sync did, or would do when it has not run yet.
#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SavesReport {
    /// False when the device's profile names no save folders, so nothing was compared.
    pub supported: bool,
    pub to_library: usize,
    pub to_device: usize,
    pub conflicts: Vec<SaveConflict>,
    pub failed: Vec<SaveFailure>,
}

struct PlannedFile {
    key: String,
    library: PathBuf,
    device: PathBuf,
    step: Step,
    /// The fingerprint both sides hold once the step has run.
    settled: Option<String>,
}

fn plan(folders: &[SaveFolder], manifest: &Manifest, report: &mut SavesReport) -> Vec<PlannedFile> {
    let mut planned = Vec::new();
    for folder in folders {
        let mut names = BTreeSet::new();
        relative_files(&folder.library, "", &mut names);
        let mut on_device = BTreeSet::new();
        relative_files(&folder.device, "", &mut on_device);
        names.extend(
            on_device
                .into_iter()
                .filter(|name| folder.holds_on_device(name)),
        );
        for name in names {
            let key = format!("{}/{name}", folder.key);
            let (library, device) = (under(&folder.library, &name), under(&folder.device, &name));
            let prints = fingerprint(&library).and_then(|l| Ok((l, fingerprint(&device)?)));
            let (library_print, device_print) = match prints {
                Ok(prints) => prints,
                Err(err) => {
                    report.failed.push(SaveFailure {
                        key,
                        message: format!("Couldn't read {name}: {err}"),
                    });
                    continue;
                }
            };
            let last = manifest.files.get(&key).map(String::as_str);
            let step = decide(library_print.as_deref(), device_print.as_deref(), last);
            let settled = match step {
                Step::InSync | Step::ToDevice => library_print,
                Step::ToLibrary => device_print,
                Step::Conflict => last.map(str::to_string),
            };
            planned.push(PlannedFile {
                key,
                library,
                device,
                step,
                settled,
            });
        }
    }
    planned
}

fn tally(planned: &[PlannedFile], report: &mut SavesReport) {
    for file in planned {
        match file.step {
            Step::InSync => {}
            Step::ToDevice => report.to_device += 1,
            Step::ToLibrary => report.to_library += 1,
            Step::Conflict => report.conflicts.push(SaveConflict {
                key: file.key.clone(),
                library: describe(&file.library),
                device: describe(&file.device),
            }),
        }
    }
}

/// Compares the two sides without copying anything.
pub fn preview(folders: &[SaveFolder], mount: &Path) -> SavesReport {
    let mut report = SavesReport {
        supported: !folders.is_empty(),
        ..SavesReport::default()
    };
    let planned = plan(folders, &read_manifest(mount), &mut report);
    tally(&planned, &mut report);
    report
}

/// Copies every save one side changed to the other and records what both now hold. Conflicts
/// stay as they are. Running it again with nothing changed copies nothing.
pub fn sync(folders: &[SaveFolder], mount: &Path) -> SavesReport {
    let mut report = SavesReport {
        supported: !folders.is_empty(),
        ..SavesReport::default()
    };
    let mut manifest = read_manifest(mount);
    let planned = plan(folders, &manifest, &mut report);
    let mut done = Vec::with_capacity(planned.len());
    for file in planned {
        let copied = match file.step {
            Step::ToDevice => copy_save(&file.library, &file.device),
            Step::ToLibrary => copy_save(&file.device, &file.library),
            Step::InSync | Step::Conflict => Ok(()),
        };
        if let Err(err) = copied {
            report.failed.push(SaveFailure {
                key: file.key,
                message: format!("Couldn't copy: {err}"),
            });
            continue;
        }
        if let Some(settled) = &file.settled {
            manifest.files.insert(file.key.clone(), settled.clone());
        }
        done.push(file);
    }
    tally(&done, &mut report);
    if let Err(err) = write_manifest(mount, &manifest) {
        report.failed.push(SaveFailure {
            key: ".pocketsync/saves.json".into(),
            message: format!("Couldn't record the sync on the device: {err}"),
        });
    }
    report
}

/// Copies a save, keeping its modified time where the filesystem has one. A library drive that
/// Android reaches only through the folder picker takes the bytes through `storage`.
fn copy_save(from: &Path, to: &Path) -> std::io::Result<()> {
    if storage::reached_through_picker(to) {
        return storage::write_atomically(to, &storage::read(from)?);
    }
    crate::installs::copy_file(from, to)
}

/// Which copy of a conflicting save the user keeps.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Keep {
    Library,
    Device,
}

/// Overwrites the other side with the kept copy and records it as agreed.
pub fn resolve(folders: &[SaveFolder], mount: &Path, key: &str, keep: Keep) -> Result<(), String> {
    let (folder, name) = folders
        .iter()
        .find_map(|folder| {
            let name = key.strip_prefix(&folder.key)?.strip_prefix('/')?;
            Some((folder, name))
        })
        .filter(|(_, name)| !name.split('/').any(|part| part == ".." || part.is_empty()))
        .ok_or_else(|| format!("{key} is not in this device's save folders"))?;
    let (library, device) = (under(&folder.library, name), under(&folder.device, name));
    let (from, to) = match keep {
        Keep::Library => (&library, &device),
        Keep::Device => (&device, &library),
    };
    copy_save(from, to).map_err(|err| format!("Couldn't copy {name}: {err}"))?;
    let settled = fingerprint(to)
        .map_err(|err| err.to_string())?
        .ok_or_else(|| format!("{name} is gone"))?;
    let mut manifest = read_manifest(mount);
    manifest.files.insert(key.to_string(), settled);
    write_manifest(mount, &manifest).map_err(|err| err.to_string())
}

/// A device's save folders and mount, checked so a sync can't write into a missing drive.
pub struct DeviceSaves {
    pub mount: PathBuf,
    pub folders: Vec<SaveFolder>,
}

pub fn load(conn: &Connection, device_id: &str, library_root: &str) -> Result<DeviceSaves, String> {
    let device = devices::find(conn, device_id)
        .map_err(|err| err.to_string())?
        .ok_or_else(|| format!("Device with id {device_id} not found"))?;
    let mount = devices::mount_of(&device)
        .filter(|mount| Path::new(mount).exists())
        .ok_or_else(|| format!("{} is not connected", device.name))?;
    if !library::availability(Path::new(library_root)).exists {
        return Err("The library drive is not connected".into());
    }
    let profile = profiles::list(conn)
        .map_err(|err| err.to_string())?
        .into_iter()
        .find(|profile| profile.id == device.profile_id)
        .ok_or_else(|| format!("Device profile {} not found", device.profile_id))?;
    let mount = PathBuf::from(mount);
    let roms = library::list_roms(conn).map_err(|err| err.to_string())?;
    Ok(DeviceSaves {
        folders: folders(&profile, library_root, &mount, &roms),
        mount,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{Duration, SystemTime};

    struct Sides {
        _dir: tempfile::TempDir,
        library: PathBuf,
        mount: PathBuf,
        folders: Vec<SaveFolder>,
    }

    fn deck_profile() -> DeviceProfile {
        profiles::built_in()
            .into_iter()
            .find(|profile| profile.id == "steamdeck")
            .unwrap()
    }

    fn sides() -> Sides {
        let dir = tempfile::tempdir().unwrap();
        let library = dir.path().join("SSD/Emulation");
        let mount = dir.path().join("deck");
        fs::create_dir_all(&library).unwrap();
        fs::create_dir_all(&mount).unwrap();
        let folders = folders(&deck_profile(), library.to_str().unwrap(), &mount, &[]);
        Sides {
            _dir: dir,
            library,
            mount,
            folders,
        }
    }

    fn write(path: &Path, contents: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn read(path: &Path) -> String {
        fs::read_to_string(path).unwrap()
    }

    impl Sides {
        fn library_save(&self) -> PathBuf {
            self.library.join("saves/retroarch/gba/Pokemon Emerald.srm")
        }
        fn device_save(&self) -> PathBuf {
            self.mount
                .join("Emulation/saves/retroarch/gba/Pokemon Emerald.srm")
        }
        fn sync(&self) -> SavesReport {
            sync(&self.folders, &self.mount)
        }
    }

    #[test]
    fn the_deck_profile_maps_retroarch_saves_and_states_per_rom_folder() {
        let sides = sides();
        let sms = sides
            .folders
            .iter()
            .find(|folder| folder.key == "states/retroarch/sms")
            .unwrap();
        assert_eq!(sms.library, sides.library.join("states/retroarch/sms"));
        assert_eq!(
            sms.device,
            sides.mount.join("Emulation/states/retroarch/mastersystem")
        );
    }

    #[test]
    fn decides_by_which_side_moved_since_the_last_sync() {
        use Step::*;
        let cases = [
            (Some("a"), Some("a"), None, InSync),
            (None, None, None, InSync),
            (Some("a"), None, None, ToDevice),
            (None, Some("a"), Some("a"), ToLibrary),
            (Some("b"), Some("a"), Some("a"), ToDevice),
            (Some("a"), Some("b"), Some("a"), ToLibrary),
            (Some("b"), Some("c"), Some("a"), Conflict),
            (Some("b"), Some("c"), None, Conflict),
        ];
        for (library, device, last, step) in cases {
            assert_eq!(
                decide(library, device, last),
                step,
                "{library:?} {device:?} {last:?}"
            );
        }
    }

    #[test]
    fn pulls_new_device_saves_pushes_library_saves_then_has_nothing_to_do() {
        let sides = sides();
        write(&sides.device_save(), "played on the deck");
        let library_state = sides.library.join("states/retroarch/snes/Mario.state1");
        write(&library_state, "state from the mac");
        write(
            &sides.mount.join("Emulation/saves/retroarch/gba/.DS_Store"),
            "junk",
        );

        let before = preview(&sides.folders, &sides.mount);
        assert_eq!((before.to_library, before.to_device), (1, 1));
        assert!(!sides.library_save().exists(), "a preview copies nothing");

        let first = sides.sync();
        assert_eq!((first.to_library, first.to_device), (1, 1));
        assert!(first.conflicts.is_empty() && first.failed.is_empty());
        assert_eq!(read(&sides.library_save()), "played on the deck");
        assert_eq!(
            read(
                &sides
                    .mount
                    .join("Emulation/states/retroarch/snes/Mario.state1")
            ),
            "state from the mac"
        );
        assert!(!sides.library.join("saves/retroarch/gba/.DS_Store").exists());

        assert_eq!(
            sides.sync(),
            SavesReport {
                supported: true,
                ..SavesReport::default()
            }
        );
    }

    #[test]
    fn a_save_changed_on_one_side_replaces_the_other() {
        let sides = sides();
        write(&sides.library_save(), "level 10");
        sides.sync();
        write(&sides.device_save(), "level 12");
        assert_eq!(sides.sync().to_library, 1);
        assert_eq!(read(&sides.library_save()), "level 12");

        write(&sides.library_save(), "level 15");
        assert_eq!(sides.sync().to_device, 1);
        assert_eq!(read(&sides.device_save()), "level 15");
    }

    #[test]
    fn a_save_changed_on_both_sides_is_left_alone_until_resolved() {
        let sides = sides();
        write(&sides.library_save(), "level 10");
        sides.sync();
        write(&sides.library_save(), "level 11 on the mac");
        write(&sides.device_save(), "level 14 on the deck");

        let report = sides.sync();
        let key = "saves/retroarch/gba/Pokemon Emerald.srm";
        assert_eq!(report.conflicts.len(), 1);
        assert_eq!(report.conflicts[0].key, key);
        assert_eq!(report.conflicts[0].device.as_ref().unwrap().size, 20);
        assert_eq!(read(&sides.library_save()), "level 11 on the mac");
        assert_eq!(read(&sides.device_save()), "level 14 on the deck");
        assert_eq!(
            sides.sync().conflicts.len(),
            1,
            "still a conflict next time"
        );

        resolve(&sides.folders, &sides.mount, key, Keep::Device).unwrap();
        assert_eq!(read(&sides.library_save()), "level 14 on the deck");
        assert_eq!(
            sides.sync(),
            SavesReport {
                supported: true,
                ..SavesReport::default()
            }
        );
    }

    #[test]
    fn two_different_saves_on_a_first_sync_are_a_conflict() {
        let sides = sides();
        write(&sides.library_save(), "mac");
        write(&sides.device_save(), "deck");
        assert_eq!(sides.sync().conflicts.len(), 1);
    }

    #[test]
    fn a_copied_save_keeps_its_modified_time() {
        let sides = sides();
        write(&sides.device_save(), "deck");
        let played = SystemTime::now() - Duration::from_secs(3600);
        fs::File::options()
            .write(true)
            .open(sides.device_save())
            .unwrap()
            .set_modified(played)
            .unwrap();
        sides.sync();
        assert_eq!(
            fs::metadata(sides.library_save())
                .unwrap()
                .modified()
                .unwrap(),
            played
        );
    }

    #[test]
    fn resolve_refuses_paths_outside_the_save_folders() {
        let sides = sides();
        for key in ["saves/retroarch/gba/../../../escape", "roms/gba/x.gba"] {
            assert!(resolve(&sides.folders, &sides.mount, key, Keep::Device).is_err());
        }
    }

    #[test]
    fn a_profile_without_save_folders_reports_unsupported() {
        let dir = tempfile::tempdir().unwrap();
        let onion = profiles::built_in()
            .into_iter()
            .find(|profile| profile.id == "onion-os")
            .unwrap();
        let folders = folders(&onion, "/library", dir.path(), &[]);
        assert!(!preview(&folders, dir.path()).supported);
    }
}
