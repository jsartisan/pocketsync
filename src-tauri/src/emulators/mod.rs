pub mod android;
pub mod catalog;
pub mod install;
pub mod launch;
pub mod macos;
pub mod steamos;
pub mod updates;

use std::ffi::OsStr;
use std::io::Read;
use std::path::Path;
use std::process::Command;

use rusqlite::{Connection, OptionalExtension};

use crate::api::ApiResult;
use crate::installs::{self, InstallPlan, SaveFolder};
use crate::library;
use serde::Serialize;

use catalog::{emulator, EmulatorId};
use launch::{
    build_launch_command, CpuArch, LaunchCommand, LaunchError, LaunchPaths, LibraryLayout,
    PreLaunch,
};

pub fn download(url: &str) -> Result<Vec<u8>, String> {
    Ok(download_with_progress(url, &mut |_| {})?)
}

#[derive(Debug, Clone, PartialEq)]
pub enum DownloadError {
    /// The server answered that the file isn't there (404 or 410), so retrying won't help.
    Missing {
        url: String,
    },
    Failed(String),
}

impl DownloadError {
    /// What to tell the user when downloading `name` failed.
    pub fn user_message(&self, name: &str) -> String {
        match self {
            DownloadError::Missing { .. } => format!(
                "{name}'s download is missing from its server, so it can't be installed right now. Your connection is fine."
            ),
            DownloadError::Failed(_) => {
                format!("Couldn't download {name}. Check your connection and try again.")
            }
        }
    }
}

impl From<DownloadError> for String {
    fn from(error: DownloadError) -> Self {
        match error {
            DownloadError::Missing { url } => format!("Download not found: {url}"),
            DownloadError::Failed(message) => message,
        }
    }
}

/// Bytes received so far, and the download's size when the server sends it.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct DownloadProgress {
    pub received: u64,
    pub total: Option<u64>,
}

/// Downloads `url`, reporting progress about every 256 KB.
pub fn download_with_progress(
    url: &str,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> Result<Vec<u8>, DownloadError> {
    const REPORT_EVERY: u64 = 256 * 1024;
    let failed = |err: &dyn std::fmt::Display| DownloadError::Failed(err.to_string());
    let mut response = crate::http::blocking_client()
        .get(url)
        .send()
        .map_err(|err| failed(&err))?;
    let status = response.status();
    if matches!(status.as_u16(), 404 | 410) {
        return Err(DownloadError::Missing { url: url.into() });
    }
    if !status.is_success() {
        return Err(DownloadError::Failed(format!(
            "Download failed with HTTP {}: {url}",
            status.as_u16()
        )));
    }
    let total = response.content_length();
    let mut data = Vec::with_capacity(total.unwrap_or(0) as usize);
    let mut buffer = [0u8; 64 * 1024];
    let mut reported = 0;
    loop {
        let read = response.read(&mut buffer).map_err(|err| failed(&err))?;
        if read == 0 {
            break;
        }
        data.extend_from_slice(&buffer[..read]);
        let received = data.len() as u64;
        if received - reported >= REPORT_EVERY {
            reported = received;
            on_progress(DownloadProgress { received, total });
        }
    }
    on_progress(DownloadProgress {
        received: data.len() as u64,
        total,
    });
    Ok(data)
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

/// Facts about the machine Pokketsync runs on.
#[derive(Clone)]
pub struct Host {
    pub home_dir: String,
    /// Where the app keeps its own files.
    pub app_data_dir: String,
    /// The folder that holds romie.db.
    pub data_dir: std::path::PathBuf,
    /// Scratch space for downloads, such as an emulator APK on its way to Android's installer.
    #[cfg_attr(not(target_os = "android"), allow(dead_code))]
    pub cache_dir: String,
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
                    name: emulator(id).name.as_str(),
                },
            },
            _ => PlayResult::fail(error.kind(), error.message()),
        }
    }
}

/// A launch command, and the save folders to meet the library's when the game is a local copy.
pub struct ReadyLaunch {
    command: LaunchCommand,
    local_saves: Option<LocalSaves>,
}

struct LocalSaves {
    folders: Vec<SaveFolder>,
    library_root: String,
}

impl LocalSaves {
    fn sync(&self) {
        if let Err(err) = installs::sync_saves(&self.folders, &self.library_root) {
            log::error!("Couldn't sync saves with the library: {err}");
        }
    }
}

fn db_failure(err: rusqlite::Error) -> ApiResult<()> {
    failure(err.to_string(), "Couldn't read your library.")
}

fn find_rom(conn: &Connection, rom_id: &str) -> Result<library::Rom, ApiResult<()>> {
    library::list_roms(conn)
        .map_err(db_failure)?
        .into_iter()
        .find(|rom| rom.id == rom_id)
        .ok_or_else(|| failure("rom-not-found", "This ROM is no longer in your library."))
}

/// Refuses a ROM whose library file can't be read right now.
fn check_library_file(rom: &library::Rom) -> Result<(), ApiResult<()>> {
    let availability = library::availability(Path::new(&rom.file_path));
    if availability.volume_disconnected {
        return Err(failure(
            "volume-disconnected",
            "The drive with this ROM isn't connected. Plug it in and try again.",
        ));
    }
    if !availability.exists {
        return Err(failure(
            "rom-file-missing",
            format!("The ROM file is missing: {}", rom.file_path),
        ));
    }
    Ok(())
}

fn mac_arch() -> Result<CpuArch, PlayResult> {
    match std::env::consts::ARCH {
        "aarch64" => Ok(CpuArch::Arm64),
        "x86_64" => Ok(CpuArch::X64),
        other => Err(PlayResult::fail(
            "unsupported-arch",
            format!("Playing games isn't supported on {other} Macs."),
        )),
    }
}

/// The emulator that plays `system` on this device.
fn player_here(system: &str) -> Result<catalog::Player, LaunchError> {
    if cfg!(target_os = "android") {
        return catalog::player(catalog::Platform::Android, system)
            .ok_or_else(|| LaunchError::UnsupportedSystem(system.to_string()));
    }
    launch::player_for(system)
}

/// Opens an installed game in its Android emulator app. Games play from the phone's own copy,
/// because emulator apps can't open files on a USB drive Android keeps hidden from them.
#[cfg(target_os = "android")]
pub fn play_on_android(conn: &Connection, rom_id: &str, host: &Host) -> PlayResult {
    let rom = match find_rom(conn, rom_id) {
        Ok(rom) => rom,
        Err(refused) => return PlayResult::Done(refused),
    };
    let player = match player_here(&rom.system) {
        Ok(player) => player,
        Err(error) => return error.into(),
    };
    let id = player.emulator();
    let installed = emulator(id)
        .android
        .as_ref()
        .is_some_and(|app| android::plugin::is_installed(&app.package));
    if !installed {
        return LaunchError::EmulatorNotInstalled(id).into();
    }
    let Some(rom_path) = installs::installed_copy(&rom, &installs::local_root(&host.home_dir))
    else {
        return PlayResult::fail(
            "not-installed-here",
            "Install this game on your phone first, then play it.",
        );
    };
    if let Err((error, message)) = give_app_system_files(conn, id, host) {
        return PlayResult::fail(error, format!("{message}, then tap Play again."));
    }
    let core_file = match player {
        catalog::Player::Libretro { core } => {
            let file = android::core_path(&installs::local_root(&host.home_dir), core);
            if let Err(error) = ensure_android_core(core, &file) {
                return PlayResult::fail(
                    error,
                    format!("Couldn't download the {core} core. Check your connection, then tap Play again."),
                );
            }
            file
        }
        catalog::Player::Standalone(_) => String::new(),
    };
    let Some(intent) = android::launch_intent(player, &rom_path, &core_file) else {
        return PlayResult::fail(
            "no-launch",
            format!(
                "Pokketsync doesn't know how to open games in {} yet.",
                emulator(id).name
            ),
        );
    };
    match android::plugin::launch(&intent) {
        Ok(android::Opened::Game) => PlayResult::Done(ApiResult::ok(())),
        Ok(android::Opened::App) => PlayResult::fail("needs-permission", permission_message(id)),
        Err(error) => PlayResult::fail(
            error.clone(),
            format!("Couldn't start {}: {error}", emulator(id).name),
        ),
    }
}

/// Downloads the RetroArch core that plays the system, ahead of the first Play. Only Android needs
/// this: elsewhere RetroArch's launch fetches the core. Succeeds when no core plays the system.
pub fn install_core(system: &str, host: &Host) -> ApiResult<()> {
    if !cfg!(target_os = "android") {
        return ApiResult::ok(());
    }
    let Some(catalog::Player::Libretro { core }) =
        catalog::player(catalog::Platform::Android, system)
    else {
        return ApiResult::ok(());
    };
    let file = android::core_path(&installs::local_root(&host.home_dir), core);
    match ensure_android_core(core, &file) {
        Ok(()) => ApiResult::ok(()),
        Err(error) => failure(
            error,
            format!("Couldn't download the {core} core. Check your connection and try again."),
        ),
    }
}

#[cfg(not(target_os = "android"))]
fn ensure_android_core(_core: &str, _file: &str) -> Result<(), String> {
    unreachable!("only Android downloads cores ahead of Play")
}

/// Downloads the core from the libretro buildbot unless the phone has it. RetroArch copies it into
/// its own folder at launch, since Android runs no code from shared storage.
#[cfg(target_os = "android")]
fn ensure_android_core(core: &str, file: &str) -> Result<(), String> {
    let file = Path::new(file);
    if file.exists() {
        return Ok(());
    }
    let zip = download(&catalog::ANDROID_CORES_DOWNLOAD.replace("{core}", core))?;
    unzip_flat(&zip, file.parent().unwrap_or(Path::new(".")))?;
    if !file.exists() {
        return Err(format!("the {core} download had no core in it"));
    }
    Ok(())
}

/// Gives the Android app that plays `system` the system files it reads from its own folder, such
/// as Eden's keys and firmware, so its first game opens. Elsewhere emulators read the library's
/// bios folder, so there is nothing to give.
pub fn give_system_files(conn: &Connection, system: &str, host: &Host) -> ApiResult<()> {
    if !cfg!(target_os = "android") {
        return ApiResult::ok(());
    }
    let Some(player) = catalog::player(catalog::Platform::Android, system) else {
        return ApiResult::ok(());
    };
    match give_app_system_files(conn, player.emulator(), host) {
        Ok(()) => ApiResult::ok(()),
        Err((error, message)) => failure(error, format!("{message}, then set it up again.")),
    }
}

#[cfg(not(target_os = "android"))]
fn give_app_system_files(
    _conn: &Connection,
    _id: EmulatorId,
    _host: &Host,
) -> Result<(), (String, String)> {
    unreachable!("only Android apps read system files from their own folder")
}

/// The error code and the start of the message, which each caller ends with its next step.
#[cfg(target_os = "android")]
fn give_app_system_files(
    conn: &Connection,
    id: EmulatorId,
    host: &Host,
) -> Result<(), (String, String)> {
    let Some(spec) = emulator(id)
        .android
        .as_ref()
        .and_then(|app| app.system_files.as_ref())
    else {
        return Ok(());
    };
    let library_root = library_root(conn, &host.data_dir).unwrap_or_default();
    let local_root = installs::local_root(&host.home_dir);
    let name = &emulator(id).name;
    match give_system_files_to(spec, &library_root, &local_root) {
        Ok(()) => Ok(()),
        Err(SystemFilesError::Missing(files)) => Err((
            "missing-system-files".to_string(),
            format!(
                "{name} needs {files} from your library's bios folder to open games. Add it in System files with your library drive plugged in",
                files = files.join(" and "),
            ),
        )),
        Err(SystemFilesError::Copy(error)) => Err((
            error.clone(),
            format!("Couldn't give {name} your system files: {error}"),
        )),
    }
}

#[cfg(target_os = "android")]
enum SystemFilesError {
    /// Required files neither the library nor the phone has.
    Missing(Vec<String>),
    Copy(String),
}

/// Copies the system files an app reads from its own folder: from the library's bios folder to
/// the phone's, then into the app. With the library drive unplugged, the phone's copies go in.
#[cfg(target_os = "android")]
fn give_system_files_to(
    spec: &catalog::AppSystemFiles,
    library_root: &str,
    local_root: &str,
) -> Result<(), SystemFilesError> {
    use crate::storage;
    let library_bios = Path::new(library_root).join("bios");
    let local_bios = Path::new(local_root).join("bios");
    let library_connected = storage::exists(&library_bios);
    let source = if library_connected {
        &library_bios
    } else {
        &local_bios
    };
    let exists = |path: &str| storage::metadata(&source.join(path)).is_ok_and(|meta| meta.is_file);
    let list = |path: &str| {
        let folder = source.join(path);
        storage::metadata(&folder)
            .is_ok_and(|meta| meta.is_dir)
            .then(|| storage::read_dir_names(&folder).unwrap_or_default())
    };
    let missing = android::missing_files(&spec.copy, exists, list);
    if !missing.is_empty() {
        return Err(SystemFilesError::Missing(
            missing.into_iter().map(str::to_string).collect(),
        ));
    }
    let files = android::app_files(&spec.copy, exists, list);
    if files.is_empty() {
        return Ok(());
    }
    let mut staged = Vec::with_capacity(files.len());
    for file in files {
        let local = local_bios.join(&file.from);
        if library_connected {
            installs::copy_if_changed(&library_bios.join(&file.from), &local)
                .map_err(|err| SystemFilesError::Copy(err.to_string()))?;
        }
        staged.push(android::AppFile {
            from: local.to_string_lossy().into_owned(),
            to: file.to,
        });
    }
    match &spec.into {
        catalog::SystemFilesFolder::Provider(authority) => {
            android::plugin::push_to_app(authority, staged).map_err(SystemFilesError::Copy)
        }
        catalog::SystemFilesFolder::Folder(folder) => {
            for file in staged {
                installs::copy_if_changed(Path::new(&file.from), &Path::new(folder).join(&file.to))
                    .map_err(|err| SystemFilesError::Copy(err.to_string()))?;
            }
            Ok(())
        }
        catalog::SystemFilesFolder::PickInApp(_) => Ok(()),
    }
}

/// Checks the ROM and builds its launch command, for the local copy when the game is installed.
/// Reads the database, touches no network.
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
    let arch = mac_arch()?;
    let rom = find_rom(conn, rom_id).map_err(PlayResult::Done)?;
    let library_root =
        library_root(conn, &host.data_dir).map_err(|err| PlayResult::Done(db_failure(err)))?;
    let player = launch::player_for(&rom.system)?;
    let local_root = installs::local_root(&host.home_dir);
    let Some(rom_path) = installs::installed_copy(&rom, &local_root) else {
        return Err(PlayResult::fail(
            "not-installed-here",
            "Install this game on this device first, then play it.",
        ));
    };
    let local_saves = Some(LocalSaves {
        folders: installs::save_folders(&library_root, &local_root, player.emulator(), &rom.system),
        library_root: library_root.clone(),
    });
    let root = local_root;
    let paths = LaunchPaths {
        home_dir: host.home_dir.clone(),
        arch,
        app_path: emulator(player.emulator())
            .macos
            .as_ref()
            .and_then(|spec| macos::find_installed_app(spec, &host.home_dir)),
        config_dir: launch::join(&host.app_data_dir, "emulators"),
    };
    let command = build_launch_command(
        player,
        &rom.system,
        &rom_path,
        &LibraryLayout::new(&root),
        &paths,
    )?;
    Ok(ReadyLaunch {
        command,
        local_saves,
    })
}

/// Fetches what the emulator needs, such as a core, and starts it. A local copy's saves meet the
/// library's before the game starts and again once the emulator quits.
pub fn play(ready: ReadyLaunch) -> PlayResult {
    let ReadyLaunch {
        command,
        local_saves,
    } = ready;
    let name = &emulator(command.emulator).name;
    if let Some(saves) = &local_saves {
        saves.sync();
    }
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
    let mut child = match macos::spawn(&command) {
        Ok(child) => child,
        Err(error) => return PlayResult::fail(error, format!("Couldn't start {name}.")),
    };
    if let Some(saves) = local_saves {
        std::thread::spawn(move || {
            let _ = child.wait();
            saves.sync();
        });
    }
    PlayResult::Done(ApiResult::ok(()))
}

/// What installing a game needs, read from the database.
pub struct ReadyInstall {
    emulator: EmulatorId,
    plan: InstallPlan,
    library_root: String,
    host: Host,
}

/// Checks that the game can be installed on this device and plans the copy.
pub fn prepare_install_game(
    conn: &Connection,
    rom_id: &str,
    host: &Host,
) -> Result<ReadyInstall, ApiResult<()>> {
    if !cfg!(any(target_os = "macos", target_os = "android")) {
        return Err(failure(
            "unsupported-platform",
            "Installing games needs a Mac or an Android device for now.",
        ));
    }
    let rom = find_rom(conn, rom_id)?;
    check_library_file(&rom)?;
    let player =
        player_here(&rom.system).map_err(|error| failure(error.kind(), error.message()))?;
    let library_root = library_root(conn, &host.data_dir).map_err(db_failure)?;
    let local_root = installs::local_root(&host.home_dir);
    let plan = installs::plan_install(&rom, player.emulator(), &library_root, &local_root);
    let needed = installs::bytes_to_copy(&plan, rom.size.max(0) as u64);
    if let Some(free) = installs::free_space(Path::new(&plan.rom.1)) {
        if let Some(message) = space_shortfall(needed, free) {
            return Err(failure("not-enough-space", message));
        }
    }
    Ok(ReadyInstall {
        emulator: player.emulator(),
        plan,
        library_root,
        host: host.clone(),
    })
}

/// What to tell the player when the game doesn't fit, with room left over for the emulator to
/// write saves and caches.
fn space_shortfall(needed: u64, free: u64) -> Option<String> {
    const HEADROOM: u64 = 512 * 1024 * 1024;
    if needed == 0 || needed + HEADROOM <= free {
        return None;
    }
    let gigabytes = |bytes: u64| format!("{:.1} GB", bytes as f64 / (1024.0 * 1024.0 * 1024.0));
    Some(format!(
        "This game needs {} free on this device, and it has {}. Free up some space, then try again.",
        gigabytes(needed + HEADROOM),
        gigabytes(free)
    ))
}

/// Installs the game's emulator when it is missing, then copies the game into the local library.
pub fn install_game(ready: ReadyInstall) -> ApiResult<()> {
    let installed_emulator = install(ready.emulator, &ready.host, &mut |_| {});
    if let ApiResult::Failure { .. } = installed_emulator {
        return installed_emulator;
    }
    match installs::run_install(&ready.plan, &ready.library_root) {
        Ok(()) => ApiResult::ok(()),
        Err(err) => failure(
            err.to_string(),
            format!("Couldn't copy the game to this device: {err}"),
        ),
    }
}

/// Deletes the game's local copy after giving the library its newest saves.
pub fn remove_installed_game(conn: &Connection, rom_id: &str, host: &Host) -> ApiResult<()> {
    let rom = match find_rom(conn, rom_id) {
        Ok(rom) => rom,
        Err(refused) => return refused,
    };
    let local_root = installs::local_root(&host.home_dir);
    if let (Ok(player), Ok(library_root)) =
        (player_here(&rom.system), library_root(conn, &host.data_dir))
    {
        LocalSaves {
            folders: installs::save_folders(
                &library_root,
                &local_root,
                player.emulator(),
                &rom.system,
            ),
            library_root,
        }
        .sync();
    }
    match installs::remove(&rom, &local_root) {
        Ok(()) => ApiResult::ok(()),
        Err(err) => failure(
            err.to_string(),
            format!("Couldn't remove the game from this device: {err}"),
        ),
    }
}

/// The IDs of games with a local copy on this device.
pub fn installed_games(conn: &Connection, home_dir: &str) -> rusqlite::Result<Vec<String>> {
    let local_root = installs::local_root(home_dir);
    Ok(library::list_roms(conn)?
        .into_iter()
        .filter(|rom| installs::installed_copy(rom, &local_root).is_some())
        .map(|rom| rom.id)
        .collect())
}

/// Downloads the emulator's newest official build and installs it. Does nothing when it is installed.
pub fn install(
    id: EmulatorId,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    if let Some(Presence::Installed { .. }) = presence_here(id, &host.home_dir) {
        return ApiResult::ok(());
    }
    let latest = updates::latest(id, &updates::latest_releases());
    if cfg!(target_os = "android") {
        return install_android_app(&latest, host, on_progress, AppStep::Install);
    }
    if !cfg!(target_os = "macos") {
        return failure(
            "unsupported-platform",
            format!("Installing {} needs a Mac for now.", latest.name),
        );
    }
    let plan = match install::plan_install(&latest, &host.home_dir) {
        Ok(plan) => plan,
        Err(error) => return failure(error.kind(), error.message(&latest)),
    };
    match macos::install_app(&plan, on_progress) {
        Ok(_) => ApiResult::ok(()),
        Err(error) => failure(
            error,
            format!(
                "Couldn't install {}. Check your connection and try again.",
                latest.name
            ),
        ),
    }
}

/// Replaces the installed emulator with its newest official build, keeping its settings, which
/// live outside the app. Installs it when it is missing.
pub fn update(
    id: EmulatorId,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    let latest = updates::latest(id, &updates::latest_releases());
    if cfg!(target_os = "android") {
        return install_android_app(&latest, host, on_progress, AppStep::Update);
    }
    if !cfg!(target_os = "macos") {
        return failure(
            "unsupported-platform",
            format!("Updating {} needs a Mac for now.", latest.name),
        );
    }
    let Some(installed) = latest
        .macos
        .as_ref()
        .and_then(|spec| macos::find_installed_app(spec, &host.home_dir))
    else {
        return install(id, host, on_progress);
    };
    let plan = match install::plan_install(&latest, &host.home_dir) {
        Ok(plan) => plan,
        Err(error) => return failure(error.kind(), error.message(&latest)),
    };
    match macos::update_app(&plan, &installed, on_progress) {
        Ok(()) => ApiResult::ok(()),
        Err(error) => failure(
            error,
            format!(
                "Couldn't update {}. Quit it if it's open, check your connection and try again.",
                latest.name
            ),
        ),
    }
}

/// Whether Android's installer is putting the app on the phone or over an older version of it.
#[derive(Clone, Copy, PartialEq)]
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
enum AppStep {
    Install,
    Update,
}

#[cfg(not(target_os = "android"))]
fn install_android_app(
    _emulator: &catalog::EmulatorDef,
    _host: &Host,
    _on_progress: &mut dyn FnMut(DownloadProgress),
    _step: AppStep,
) -> ApiResult<()> {
    unreachable!("only Android installs Android apps")
}

/// Hands the official APK to Android's installer, or opens the Play Store page for an app that
/// ships only there. Succeeds once the app is on the phone, at the catalog's version for an update.
#[cfg(target_os = "android")]
fn install_android_app(
    emulator: &catalog::EmulatorDef,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
    step: AppStep,
) -> ApiResult<()> {
    use android::{plugin, AppInstall};
    let name = &emulator.name;
    let plan = match android::plan_install(emulator, android::device_sdk()) {
        Ok(plan) => plan,
        Err(error) => return failure(error.kind(), error.message(emulator)),
    };
    let release = updates::release_version(emulator, catalog::Platform::Android);
    let up_to_date = |package: &str| match plugin::installed_version(package) {
        None => false,
        Some(installed) => {
            step == AppStep::Install
                || !matches!((installed, release), (Some(installed), Some(release)) if updates::is_older(&installed, release))
        }
    };
    match plan {
        AppInstall::PlayStore { package } => {
            if up_to_date(&package) {
                return ApiResult::ok(());
            }
            if let Err(error) = plugin::open_play_store(&package) {
                return failure(error, format!("Couldn't open {name} in the Play Store."));
            }
            failure(
                "opened-play-store",
                format!("{name} comes from the Play Store. Install it there, then come back."),
            )
        }
        AppInstall::Apk { url, package } => {
            if up_to_date(&package) {
                return ApiResult::ok(());
            }
            let apk = std::path::Path::new(&host.cache_dir).join(format!("{package}.apk"));
            let saved = download_with_progress(&url, on_progress).and_then(|bytes| {
                std::fs::write(&apk, bytes).map_err(|err| DownloadError::Failed(err.to_string()))
            });
            if let Err(error) = saved {
                let message = error.user_message(name);
                return failure(error, message);
            }
            let installed = plugin::install_apk(&apk.to_string_lossy());
            let _ = std::fs::remove_file(&apk);
            if let Err(error) = installed {
                return failure(error.clone(), error);
            }
            if up_to_date(&package) {
                if emulator
                    .android
                    .as_ref()
                    .is_some_and(|app| app.first_run.is_some())
                {
                    let _ = plugin::open_app(&package);
                }
                ApiResult::ok(())
            } else {
                failure(
                    "install-cancelled",
                    format!("{name} wasn't installed. Try again and tap Install."),
                )
            }
        }
    }
}

/// Whether an emulator is ready on this device.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum EmulatorState {
    Installed,
    /// Installed, and the catalog has a newer official release.
    UpdateAvailable,
    Missing,
    /// Pokketsync can't install or run it on this device yet.
    Unavailable,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmulatorStatus {
    pub id: EmulatorId,
    pub name: &'static str,
    /// The library's systems this emulator plays, in system order.
    pub systems: Vec<String>,
    pub state: EmulatorState,
    /// The version the installed emulator reports, when it reports one.
    pub installed_version: Option<String>,
    /// The newer release, set when `state` is `UpdateAvailable`.
    pub latest_version: Option<String>,
    /// A step the user takes in the emulator itself before games run, when there is one.
    pub note: Option<String>,
}

/// The emulators the library's systems need on this device.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmulatorsOverview {
    pub emulators: Vec<EmulatorStatus>,
    /// Library systems no emulator plays yet.
    pub systems_without_emulator: Vec<String>,
}

/// An emulator on this device: missing, or installed with the version it reports.
#[derive(Debug, Clone, PartialEq)]
pub enum Presence {
    Missing,
    Installed { version: Option<String> },
}

/// Groups the library's systems by the emulator that plays them. `presence` says whether an
/// emulator is on this device, or `None` when the device can't run it. `latest` is the newest
/// release Pokketsync can install.
pub fn overview(
    library_systems: &std::collections::BTreeSet<String>,
    platform: catalog::Platform,
    presence: impl Fn(EmulatorId) -> Option<Presence>,
    latest: impl Fn(EmulatorId) -> Option<String>,
) -> EmulatorsOverview {
    let mut by_emulator: std::collections::BTreeMap<EmulatorId, Vec<String>> = Default::default();
    let mut systems_without_emulator = Vec::new();
    for code in crate::systems::codes() {
        if !library_systems.contains(code) {
            continue;
        }
        match catalog::player(platform, code) {
            Some(player) => by_emulator
                .entry(player.emulator())
                .or_default()
                .push(code.to_string()),
            None => systems_without_emulator.push(code.to_string()),
        }
    }
    let emulators = by_emulator
        .into_iter()
        .map(|(id, systems)| {
            let (state, installed_version, latest_version) = match presence(id) {
                None => (EmulatorState::Unavailable, None, None),
                Some(Presence::Missing) => (EmulatorState::Missing, None, None),
                Some(Presence::Installed { version }) => match (version, latest(id)) {
                    (Some(installed), Some(latest)) if updates::is_older(&installed, &latest) => (
                        EmulatorState::UpdateAvailable,
                        Some(installed),
                        Some(latest),
                    ),
                    (version, _) => (EmulatorState::Installed, version, None),
                },
            };
            EmulatorStatus {
                id,
                name: emulator(id).name.as_str(),
                systems,
                state,
                installed_version,
                latest_version,
                note: setup_note(platform, id),
            }
        })
        .collect();
    EmulatorsOverview {
        emulators,
        systems_without_emulator,
    }
}

/// What to do after Pokketsync opened the emulator on its own screen because it can't read games
/// yet. RetroArch also has no cores until the user downloads them there.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
fn permission_message(id: EmulatorId) -> String {
    format!(
        "Allow {} storage access, then tap Play again.",
        emulator(id).name
    )
}

/// What the user does in the emulator itself before it plays games, or should know about it. On
/// Android, an app with no official download is installed by hand.
fn setup_note(platform: catalog::Platform, id: EmulatorId) -> Option<String> {
    if platform == catalog::Platform::Macos {
        return emulator(id).macos.as_ref()?.note.clone();
    }
    if platform != catalog::Platform::Android {
        return None;
    }
    let app = emulator(id).android.as_ref()?;
    if app.install.is_none() {
        return Some(format!(
            "Install {name} from its store. Pokketsync opens games in it.",
            name = emulator(id).name
        ));
    }
    if let Some(step) = &app.first_run {
        return Some(format!("{step} when it first opens.",));
    }
    if let Some(catalog::AppSystemFiles {
        into: catalog::SystemFilesFolder::PickInApp(setting),
        ..
    }) = &app.system_files
    {
        return Some(format!(
            "In {name}, set {setting} to Pocketsync/bios.",
            name = emulator(id).name
        ));
    }
    None
}

/// Whether the emulator is installed here and at which version, or `None` where Pokketsync can't
/// install it yet.
pub fn presence_here(id: EmulatorId, home_dir: &str) -> Option<Presence> {
    match catalog::Platform::current() {
        catalog::Platform::Macos => {
            let spec = emulator(id).macos.as_ref()?;
            if !spec.runs_on(mac_arch().ok()?) {
                return None;
            }
            Some(match macos::find_installed_app(spec, home_dir) {
                Some(app) => Presence::Installed {
                    version: macos::app_version(&app),
                },
                None => Presence::Missing,
            })
        }
        catalog::Platform::Android => presence_on_android(id),
        _ => None,
    }
}

/// An app installed by hand counts even when Pokketsync has nowhere to install it from.
#[cfg(target_os = "android")]
fn presence_on_android(id: EmulatorId) -> Option<Presence> {
    let app = emulator(id).android.as_ref()?;
    if let Some(version) = android::plugin::installed_version(&app.package) {
        return Some(Presence::Installed { version });
    }
    app.install.as_ref().map(|_| Presence::Missing)
}

#[cfg(not(target_os = "android"))]
fn presence_on_android(_id: EmulatorId) -> Option<Presence> {
    None
}

/// The library's emulators on this device. Checks the latest catalog for updates, at most every
/// few hours.
pub fn library_overview(conn: &Connection, home_dir: &str) -> rusqlite::Result<EmulatorsOverview> {
    let systems = library::list_roms(conn)?
        .into_iter()
        .map(|rom| rom.system)
        .collect();
    let platform = catalog::Platform::current();
    let releases = std::cell::OnceCell::new();
    Ok(overview(
        &systems,
        platform,
        |id| presence_here(id, home_dir),
        |id| {
            let releases = releases.get_or_init(updates::latest_releases);
            updates::release_version(&updates::latest(id, releases), platform).map(str::to_owned)
        },
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn serve_once(status_line: &'static str) -> String {
        use std::io::Write;
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/app.apk", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0u8; 1024];
            let _ = stream.read(&mut request);
            let _ = write!(
                stream,
                "{status_line}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
            );
        });
        url
    }

    #[test]
    fn a_missing_download_does_not_blame_the_connection() {
        let url = serve_once("HTTP/1.1 404 Not Found");
        let error = download_with_progress(&url, &mut |_| {}).unwrap_err();
        assert_eq!(error, DownloadError::Missing { url });
        assert!(!error
            .user_message("RetroArch")
            .contains("connection and try again"));
    }

    #[test]
    fn a_server_error_still_suggests_trying_again() {
        let url = serve_once("HTTP/1.1 503 Service Unavailable");
        let error = download_with_progress(&url, &mut |_| {}).unwrap_err();
        assert!(matches!(error, DownloadError::Failed(_)));
        assert!(error.user_message("RetroArch").contains("try again"));
    }

    #[test]
    fn refuses_a_game_bigger_than_the_free_space() {
        const GB: u64 = 1024 * 1024 * 1024;
        assert_eq!(
            space_shortfall(8 * GB, 2 * GB).as_deref(),
            Some("This game needs 8.5 GB free on this device, and it has 2.0 GB. Free up some space, then try again.")
        );
        assert_eq!(space_shortfall(GB, 2 * GB), None);
        assert_eq!(space_shortfall(0, 0), None);
    }

    #[test]
    fn asks_for_storage_access_when_the_emulator_opened_without_the_game() {
        assert_eq!(
            permission_message(EmulatorId::Retroarch),
            "Allow RetroArch storage access, then tap Play again."
        );
    }

    #[test]
    fn groups_library_systems_by_emulator_with_each_ones_state() {
        let systems = ["gba", "snes", "ps2", "switch", "psp"]
            .map(String::from)
            .into_iter()
            .collect();
        let installed = |version: &str| Presence::Installed {
            version: Some(version.into()),
        };
        let result = overview(
            &systems,
            catalog::Platform::Macos,
            |id| match id {
                EmulatorId::Retroarch => Some(installed("1.22.2")),
                EmulatorId::Pcsx2 => Some(installed("v2.8.2")),
                _ => Some(Presence::Missing),
            },
            |id| match id {
                EmulatorId::Retroarch => Some("1.22.2".into()),
                _ => Some("2.9.0".into()),
            },
        );
        assert_eq!(
            result,
            EmulatorsOverview {
                emulators: vec![
                    EmulatorStatus {
                        id: EmulatorId::Retroarch,
                        name: "RetroArch",
                        systems: vec!["snes".into(), "gba".into()],
                        state: EmulatorState::Installed,
                        installed_version: Some("1.22.2".into()),
                        latest_version: None,
                        note: None,
                    },
                    EmulatorStatus {
                        id: EmulatorId::Ppsspp,
                        name: "PPSSPP",
                        systems: vec!["psp".into()],
                        state: EmulatorState::Missing,
                        installed_version: None,
                        latest_version: None,
                        note: None,
                    },
                    EmulatorStatus {
                        id: EmulatorId::Pcsx2,
                        name: "PCSX2",
                        systems: vec!["ps2".into()],
                        state: EmulatorState::UpdateAvailable,
                        installed_version: Some("v2.8.2".into()),
                        latest_version: Some("2.9.0".into()),
                        note: None,
                    },
                    EmulatorStatus {
                        id: EmulatorId::Eden,
                        name: "Eden",
                        systems: vec!["switch".into()],
                        state: EmulatorState::Missing,
                        installed_version: None,
                        latest_version: None,
                        note: Some(
                            "Eden's Mac build is experimental, so some games may not run.".into()
                        ),
                    },
                ],
                systems_without_emulator: vec![],
            }
        );
        let linux = overview(&systems, catalog::Platform::Linux, |_| None, |_| None);
        assert_eq!(linux.systems_without_emulator, ["switch"]);
        let android = overview(
            &systems,
            catalog::Platform::Android,
            |_| Some(Presence::Installed { version: None }),
            |_| Some("9.9".into()),
        );
        assert!(
            android
                .emulators
                .iter()
                .all(|status| status.state == EmulatorState::Installed),
            "an app that reports no version is never offered an update"
        );
        let note = |id| {
            android
                .emulators
                .iter()
                .find(|status| status.id == id)
                .and_then(|status| status.note.clone())
                .unwrap_or_default()
        };
        assert_eq!(
            note(EmulatorId::Retroarch),
            "Allow it storage access when it first opens."
        );
        assert!(note(EmulatorId::Armsx2).contains("Pocketsync/bios"));
        let elsewhere = overview(&systems, catalog::Platform::Macos, |_| None, |_| None);
        assert!(elsewhere
            .emulators
            .iter()
            .all(|status| status.state == EmulatorState::Unavailable));
    }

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
