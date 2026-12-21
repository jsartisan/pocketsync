//! System files games need, such as BIOS, Switch keys and firmware. They are kept once in the
//! library's `bios` folder, and `system-files.json` lists what each system needs there.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};

use crate::{storage, systems};

/// Where firmware `.nca` files go inside the bios folder, as `system-files.json` names it.
const FIRMWARE_DIR: &str = "switch/firmware";

/// One thing a system needs. Paths are relative to the bios folder, and a file name may hold `*`.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Requirement {
    label: String,
    description: String,
    required: bool,
    /// Present when any one of these is.
    #[serde(default)]
    any_of: Vec<String>,
    /// Present when every one of these is.
    #[serde(default)]
    all_of: Vec<String>,
    /// Present when this folder holds a file.
    folder: Option<String>,
}

fn requirements() -> &'static BTreeMap<String, Vec<Requirement>> {
    static REQUIREMENTS: OnceLock<BTreeMap<String, Vec<Requirement>>> = OnceLock::new();
    REQUIREMENTS.get_or_init(|| {
        serde_json::from_str(include_str!(
            "../../app/packages/device-profiles/emulators/system-files.json"
        ))
        .expect("system-files.json is valid")
    })
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileStatus {
    pub label: String,
    pub description: String,
    pub required: bool,
    pub present: bool,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemFiles {
    pub system: String,
    pub files: Vec<FileStatus>,
}

/// `*` matches any run of characters. Case is ignored, as BIOS names vary in case.
fn glob_matches(pattern: &str, name: &str) -> bool {
    let (pattern, name) = (pattern.to_lowercase(), name.to_lowercase());
    match pattern.split_once('*') {
        None => pattern == name,
        Some((prefix, suffix)) => {
            name.len() >= prefix.len() + suffix.len()
                && name.starts_with(prefix)
                && name.ends_with(suffix)
        }
    }
}

fn split(path: &str) -> (&str, &str) {
    path.rsplit_once('/').unwrap_or(("", path))
}

fn names_in(dir: &Path) -> Vec<String> {
    storage::read_dir_names(dir).unwrap_or_default()
}

fn has(bios: &Path, pattern: &str) -> bool {
    let (dir, file) = split(pattern);
    names_in(&bios.join(dir))
        .iter()
        .any(|name| glob_matches(file, name))
}

fn is_present(bios: &Path, requirement: &Requirement) -> bool {
    if let Some(folder) = &requirement.folder {
        return !names_in(&bios.join(folder)).is_empty();
    }
    let any = requirement.any_of.is_empty() || requirement.any_of.iter().any(|p| has(bios, p));
    let all = requirement.all_of.iter().all(|p| has(bios, p));
    any && all
}

/// What each of the library's systems needs, and whether the bios folder has it, in system order.
pub fn status(library_root: &str, library_systems: &BTreeSet<String>) -> Vec<SystemFiles> {
    let bios = Path::new(library_root).join("bios");
    systems::codes()
        .filter(|code| library_systems.contains(*code))
        .filter_map(|code| {
            let needs = requirements().get(code)?;
            Some(SystemFiles {
                system: code.to_string(),
                files: needs
                    .iter()
                    .map(|requirement| FileStatus {
                        label: requirement.label.clone(),
                        description: requirement.description.clone(),
                        required: requirement.required,
                        present: is_present(&bios, requirement),
                    })
                    .collect(),
            })
        })
        .collect()
}

/// The BIOS files in the library's bios folder that emulators read from one flat system folder,
/// such as RetroArch's, for these systems. Keys and firmware in subfolders are left out, as each
/// emulator that needs them reads its own folder.
pub fn flat_bios_files(library_root: &Path, systems: &BTreeSet<&str>) -> Vec<String> {
    let names = names_in(&library_root.join("bios"));
    let mut found = BTreeSet::new();
    for (system, needs) in requirements() {
        if !systems.contains(system.as_str()) {
            continue;
        }
        let patterns = needs
            .iter()
            .flat_map(|requirement| requirement.any_of.iter().chain(&requirement.all_of))
            .filter(|pattern| !pattern.contains('/'));
        for pattern in patterns {
            found.extend(
                names
                    .iter()
                    .filter(|name| glob_matches(pattern, name))
                    .cloned(),
            );
        }
    }
    found.into_iter().collect()
}

/// Where a picked file goes, decided by its name.
#[derive(Debug, PartialEq)]
enum Placement {
    /// Copy to this path inside the bios folder.
    File(String),
    /// A firmware zip, whose `.nca` files go into the firmware folder.
    FirmwareZip,
}

fn place(name: &str) -> Option<Placement> {
    let lower = name.to_lowercase();
    if lower.ends_with(".nca") {
        return Some(Placement::File(format!("{FIRMWARE_DIR}/{name}")));
    }
    if lower.ends_with(".zip") {
        return Some(Placement::FirmwareZip);
    }
    library_place(name).map(Placement::File)
}

/// Where a BIOS or key file belongs inside the bios folder, by its name alone: `prod.keys` goes to
/// `switch/prod.keys`, `scph5501.bin` stays at the top.
pub(crate) fn library_place(name: &str) -> Option<String> {
    let named = requirements()
        .values()
        .flatten()
        .flat_map(|requirement| requirement.any_of.iter().chain(&requirement.all_of))
        .find(|pattern| glob_matches(split(pattern).1, name));
    if let Some(pattern) = named {
        let (dir, _) = split(pattern);
        return Some(if dir.is_empty() {
            name.to_string()
        } else {
            format!("{dir}/{name}")
        });
    }
    crate::organize::BIOS_FILES
        .contains(&name.to_lowercase().as_str())
        .then(|| name.to_string())
}

#[derive(Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AddResult {
    /// Paths inside the bios folder that were written.
    pub added: Vec<String>,
    /// Picked files Pokketsync didn't recognise, by name.
    pub unrecognised: Vec<String>,
}

fn write_atomically(target: &Path, contents: &mut dyn io::Read) -> io::Result<()> {
    if let Some(dir) = target.parent() {
        fs::create_dir_all(dir)?;
    }
    let partial = target.with_extension("partial");
    io::copy(contents, &mut fs::File::create(&partial)?)?;
    fs::rename(&partial, target)
}

/// Copies the `.nca` files in a firmware zip into the firmware folder. Returns how many it found.
fn extract_firmware(zip: &Path, bios: &Path) -> io::Result<Vec<String>> {
    let mut archive = zip::ZipArchive::new(fs::File::open(zip)?).map_err(io::Error::other)?;
    let mut written = Vec::new();
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(io::Error::other)?;
        let Some(name) = Path::new(entry.name())
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
        else {
            continue;
        };
        if entry.is_dir() || !name.to_lowercase().ends_with(".nca") {
            continue;
        }
        let relative = format!("{FIRMWARE_DIR}/{name}");
        write_atomically(&bios.join(&relative), &mut entry)?;
        written.push(relative);
    }
    Ok(written)
}

/// Copies each picked file to its place in the library's bios folder.
pub fn add(library_root: &str, picked: &[PathBuf]) -> io::Result<AddResult> {
    let bios = Path::new(library_root).join("bios");
    let mut result = AddResult::default();
    for path in picked {
        let name = path
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default();
        match place(&name) {
            Some(Placement::File(relative)) => {
                write_atomically(&bios.join(&relative), &mut fs::File::open(path)?)?;
                result.added.push(relative);
            }
            Some(Placement::FirmwareZip) => {
                let written = extract_firmware(path, &bios)?;
                if written.is_empty() {
                    result.unrecognised.push(name);
                } else {
                    result.added.push(FIRMWARE_DIR.to_string());
                }
            }
            None => result.unrecognised.push(name),
        }
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn library() -> tempfile::TempDir {
        tempfile::tempdir().unwrap()
    }

    fn systems(codes: &[&str]) -> BTreeSet<String> {
        codes.iter().map(|code| code.to_string()).collect()
    }

    #[test]
    fn picks_the_flat_bios_files_of_the_systems_asked_for() {
        let library = library();
        let bios = library.path().join("bios");
        fs::create_dir_all(bios.join("switch")).unwrap();
        for name in ["gba_bios.bin", "SCPH5501.BIN", "bios7.bin", "readme.txt"] {
            fs::write(bios.join(name), "bios").unwrap();
        }
        fs::write(bios.join("switch/prod.keys"), "keys").unwrap();
        let systems = BTreeSet::from(["gba", "psx", "switch"]);
        assert_eq!(
            flat_bios_files(library.path(), &systems),
            ["SCPH5501.BIN", "gba_bios.bin"]
        );
    }

    #[test]
    fn every_system_in_the_data_file_is_one_pocketsync_knows() {
        for code in requirements().keys() {
            assert!(systems::codes().any(|known| known == code), "{code}");
        }
        let switch = &requirements()["switch"];
        assert!(switch
            .iter()
            .any(|r| r.folder.as_deref() == Some(FIRMWARE_DIR)));
    }

    #[test]
    fn reports_what_each_library_system_needs_and_has() {
        let library = library();
        let bios = library.path().join("bios");
        fs::create_dir_all(bios.join("switch")).unwrap();
        fs::write(bios.join("switch/prod.keys"), "keys").unwrap();
        fs::write(bios.join("SCPH5501.BIN"), "bios").unwrap();

        let root = library.path().to_str().unwrap();
        let result = status(root, &systems(&["psx", "switch", "snes"]));
        assert_eq!(
            result.iter().map(|s| s.system.as_str()).collect::<Vec<_>>(),
            ["switch", "psx"]
        );
        let present: Vec<_> = result[0].files.iter().map(|f| f.present).collect();
        assert_eq!(present, [true, false, false]);
        assert!(result[1].files[0].present);
    }

    #[test]
    fn adds_keys_bios_and_firmware_to_their_places() {
        let picked = tempfile::tempdir().unwrap();
        let file = |name: &str| {
            let path = picked.path().join(name);
            fs::write(&path, name).unwrap();
            path
        };
        let firmware = picked.path().join("Firmware 19.0.1.zip");
        let mut zip = zip::ZipWriter::new(fs::File::create(&firmware).unwrap());
        for name in ["a1b2.nca", "c3d4.cnmt.nca"] {
            zip.start_file(name, zip::write::SimpleFileOptions::default())
                .unwrap();
            io::Write::write_all(&mut zip, b"nca").unwrap();
        }
        zip.finish().unwrap();

        let library = library();
        let root = library.path().to_str().unwrap();
        let result = add(
            root,
            &[
                file("prod.keys"),
                file("scph5501.bin"),
                file("ps2-0230a-20080220.bin"),
                file("notes.txt"),
                firmware,
            ],
        )
        .unwrap();
        assert_eq!(
            result,
            AddResult {
                added: vec![
                    "switch/prod.keys".into(),
                    "scph5501.bin".into(),
                    "ps2-0230a-20080220.bin".into(),
                    FIRMWARE_DIR.into(),
                ],
                unrecognised: vec!["notes.txt".into()],
            }
        );
        let bios = library.path().join("bios");
        assert!(bios.join("switch/firmware/c3d4.cnmt.nca").is_file());
        assert!(status(root, &systems(&["switch"]))[0]
            .files
            .iter()
            .filter(|f| f.label != "title.keys")
            .all(|f| f.present));
    }
}
