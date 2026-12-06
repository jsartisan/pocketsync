pub mod catalog;
pub mod install;
pub mod launch;
pub mod macos;
pub mod steamos;

use std::ffi::OsStr;
use std::io::Read;
use std::path::Path;
use std::process::Command;

use rusqlite::{Connection, OptionalExtension};

use crate::api::ApiResult;
use crate::library;
use serde::Serialize;

use catalog::{emulator, EmulatorId};
use launch::{
    build_launch_command, CpuArch, LaunchCommand, LaunchError, LaunchPaths, LibraryLayout,
    PreLaunch,
};

pub fn download(url: &str) -> Result<Vec<u8>, String> {
    let response = reqwest::blocking::get(url).map_err(|err| err.to_string())?;
    let status = response.status();
    if !status.is_success() {
        return Err(format!(
            "Download failed with HTTP {}: {url}",
            status.as_u16()
        ));
    }
    response
        .bytes()
        .map(|bytes| bytes.to_vec())
        .map_err(|err| err.to_string())
}

/// Runs a command to completion. A non-zero exit is an error carrying its stderr.
pub fn run(command: &str, args: &[&OsStr]) -> Result<(), String> {
    let output = Command::new(command)
        .args(args)
        .output()
        .map_err(|err| format!("{command}: {err}"))?;
    if output.status.success() {
        return Ok(());
    }
    Err(format!(
        "{command} failed ({}): {}",
        output.status,
        String::from_utf8_lossy(&output.stderr).trim()
    ))
}

/// Extracts every file in the archive straight into `dir`, dropping the archive's folders.
pub fn unzip_flat(zip: &[u8], dir: &Path) -> Result<(), String> {
    let mut archive =
        zip::ZipArchive::new(std::io::Cursor::new(zip)).map_err(|err| err.to_string())?;
    std::fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(|err| err.to_string())?;
        if entry.is_dir() {
            continue;
        }
        let Some(name) = Path::new(entry.name()).file_name().map(OsStr::to_owned) else {
            continue;
        };
        let mut data = Vec::new();
        entry
            .read_to_end(&mut data)
            .map_err(|err| err.to_string())?;
        std::fs::write(dir.join(name), data).map_err(|err| err.to_string())?;
    }
    Ok(())
}

/// The library's Emulation folder: the `libraryPath` setting, or `<data dir>/library` until one is picked.
pub fn library_root(conn: &Connection, data_dir: &Path) -> rusqlite::Result<String> {
    let saved: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'libraryPath'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    Ok(saved.unwrap_or_else(|| data_dir.join("library").to_string_lossy().into_owned()))
}

/// Facts about the machine Pocketsync runs on.
pub struct Host {
    pub home_dir: String,
    /// Where the app keeps its own files, Electron's `userData`.
    pub app_data_dir: String,
    /// The folder that holds romie.db.
    pub data_dir: std::path::PathBuf,
}

fn failure(error: impl Into<String>, user_message: impl Into<String>) -> ApiResult<()> {
    ApiResult::fail(error, user_message)
}

/// The emulator a failed launch needs, so the renderer can offer to install it by name.
#[derive(Debug, Serialize, PartialEq)]
pub struct MissingEmulator {
    pub id: EmulatorId,
    pub name: &'static str,
}

/// The renderer's `PlayResult`: an `ApiResult`, or the failure that names the emulator to install.
#[derive(Debug, Serialize, PartialEq)]
#[serde(untagged)]
pub enum PlayResult {
    Done(ApiResult<()>),
    EmulatorMissing {
        success: bool,
        error: &'static str,
        #[serde(rename = "userMessage")]
        user_message: String,
        emulator: MissingEmulator,
    },
}

impl PlayResult {
    fn fail(error: impl Into<String>, user_message: impl Into<String>) -> Self {
        PlayResult::Done(failure(error, user_message))
    }
}

impl From<LaunchError> for PlayResult {
    fn from(error: LaunchError) -> Self {
        match error {
            LaunchError::EmulatorNotInstalled(id) => PlayResult::EmulatorMissing {
                success: false,
                error: error.kind(),
                user_message: error.message(),
                emulator: MissingEmulator {
                    id,
                    name: emulator(id).name,
                },
            },
            _ => PlayResult::fail(error.kind(), error.message()),
        }
    }
}

pub struct ReadyLaunch(LaunchCommand);

/// Checks the ROM and builds its launch command. Reads the database, touches no network.
pub fn prepare_play(
    conn: &Connection,
    rom_id: &str,
    host: &Host,
) -> Result<ReadyLaunch, PlayResult> {
    if !cfg!(target_os = "macos") {
        return Err(PlayResult::fail(
            "unsupported-platform",
            "Playing games is only supported on macOS for now.",
        ));
    }
    let arch = match std::env::consts::ARCH {
        "aarch64" => CpuArch::Arm64,
        "x86_64" => CpuArch::X64,
        other => {
            return Err(PlayResult::fail(
                "unsupported-arch",
                format!("Playing games isn't supported on {other} Macs."),
            ))
        }
    };
    let db_failure =
        |err: rusqlite::Error| PlayResult::fail(err.to_string(), "Couldn't read your library.");
    let rom = library::list_roms(conn)
        .map_err(db_failure)?
        .into_iter()
        .find(|rom| rom.id == rom_id)
        .ok_or_else(|| {
            PlayResult::fail("rom-not-found", "This ROM is no longer in your library.")
        })?;
    let availability = library::availability(Path::new(&rom.file_path));
    if availability.volume_disconnected {
        return Err(PlayResult::fail(
            "volume-disconnected",
            "The drive with this ROM isn't connected. Plug it in and try again.",
        ));
    }
    if !availability.exists {
        return Err(PlayResult::fail(
            "rom-file-missing",
            format!("The ROM file is missing: {}", rom.file_path),
        ));
    }
    let root = library_root(conn, &host.data_dir).map_err(db_failure)?;
    let player = launch::player_for(&rom.system)?;
    let paths = LaunchPaths {
        home_dir: host.home_dir.clone(),
        arch,
        app_path: emulator(player.emulator())
            .macos
            .and_then(|spec| macos::find_installed_app(&spec, &host.home_dir)),
        config_dir: launch::join(&host.app_data_dir, "emulators"),
    };
    let command = build_launch_command(
        player,
        &rom.system,
        &rom.file_path,
        &LibraryLayout::new(&root),
        &paths,
    )?;
    Ok(ReadyLaunch(command))
}

/// Fetches what the emulator needs, such as a core, and starts it.
pub fn play(ready: ReadyLaunch) -> PlayResult {
    let command = ready.0;
    let name = emulator(command.emulator).name;
    for step in &command.prepare {
        if let Err(error) = macos::prepare(step) {
            let message = match step {
                PreLaunch::EnsureCore(_) => {
                    "Couldn't download the RetroArch core for this system.".to_string()
                }
                _ => format!("Couldn't start {name}."),
            };
            return PlayResult::fail(error, message);
        }
    }
    if let Err(error) = macos::spawn(&command) {
        return PlayResult::fail(error, format!("Couldn't start {name}."));
    }
    PlayResult::Done(ApiResult::ok(()))
}

/// Downloads the emulator's official build and installs it. Does nothing when it is installed.
pub fn install(id: EmulatorId, home_dir: &str) -> ApiResult<()> {
    let emulator = emulator(id);
    if !cfg!(target_os = "macos") {
        return failure(
            "unsupported-platform",
            format!("Installing {} needs a Mac for now.", emulator.name),
        );
    }
    let plan = match install::plan_install(emulator, home_dir) {
        Ok(plan) => plan,
        Err(error) => return failure(error.kind(), error.message(emulator)),
    };
    match macos::install_dmg(&plan) {
        Ok(_) => ApiResult::ok(()),
        Err(error) => failure(
            error,
            format!(
                "Couldn't install {}. Check your connection and try again.",
                emulator.name
            ),
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_emulator_reaches_the_renderer_with_its_id_and_name() {
        let result = PlayResult::from(LaunchError::EmulatorNotInstalled(EmulatorId::Ppsspp));
        assert_eq!(
            serde_json::to_value(&result).unwrap(),
            serde_json::json!({
                "success": false,
                "error": "emulator-not-installed",
                "userMessage": "PPSSPP isn't installed.",
                "emulator": { "id": "ppsspp", "name": "PPSSPP" },
            })
        );
    }
}
