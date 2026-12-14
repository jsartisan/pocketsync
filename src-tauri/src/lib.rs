mod api;
mod apps;
mod archive;
mod backup;
mod crash;
mod db;
mod devices;
#[cfg(not(target_os = "android"))]
mod drive_watch;
mod emulators;
mod esde;
mod gamedb;
mod http;
mod import;
mod installs;
mod integrations;
mod library;
mod libretro;
mod logs;
mod media;
mod organize;
mod patch;
mod playlists;
mod profiles;
mod retroachievements;
mod rhash;
mod rom_names;
mod saves;
mod scan_cache;
mod secrets;
mod settings;
mod setup;
mod steamgriddb;
mod storage;
mod sync;
mod system_files;
mod systems;
mod usb_phones;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use futures_util::future::{BoxFuture, FutureExt, Shared};
use rusqlite::Connection;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

struct Db(Mutex<Connection>);

/// Where the library database lives; media and caches default to the same folder.
struct DataPaths {
    db_path: PathBuf,
}

impl DataPaths {
    fn data_dir(&self) -> &Path {
        self.db_path
            .parent()
            .expect("the database sits in a folder")
    }
}

struct Secrets(Box<dyn secrets::SecretStore>);

type MediaRun = Shared<BoxFuture<'static, CommandResult<media::MediaDownloadStatus>>>;

/// The running cover download, so a second request joins it instead of starting another.
#[derive(Default)]
struct MediaDownload(Mutex<Option<MediaRun>>);

/// Holds Sentry's guard so reports keep flowing until the app exits.
struct CrashReporting(#[allow(dead_code)] Option<sentry::ClientInitGuard>);

type CommandResult<T> = Result<T, String>;

fn with_db<T>(
    db: &State<Db>,
    query: impl FnOnce(&Connection) -> rusqlite::Result<T>,
) -> CommandResult<T> {
    let conn = lock(db)?;
    query(&conn).map_err(|err| err.to_string())
}

fn lock<'a>(db: &'a State<Db>) -> CommandResult<std::sync::MutexGuard<'a, Connection>> {
    db.0.lock()
        .map_err(|_| "The database lock is poisoned".to_string())
}

#[tauri::command]
fn settings_get(db: State<Db>) -> CommandResult<settings::AppSettings> {
    with_db(&db, settings::get)
}

#[tauri::command]
fn settings_update(
    db: State<Db>,
    update: settings::SettingsUpdate,
) -> CommandResult<settings::AppSettings> {
    with_db(&db, |conn| settings::update(conn, update))
}

/// Runs off the main thread: on a phone, checking files on the library drive asks Android.
#[tauri::command]
async fn rom_list(app: AppHandle) -> CommandResult<Vec<library::Rom>> {
    blocking(move || with_db(&app.state::<Db>(), library::list_roms)).await?
}

#[tauri::command]
fn rom_remove(db: State<Db>, ids: Vec<String>, delete_file: bool) -> CommandResult<()> {
    with_db(&db, |conn| library::remove_roms(conn, &ids, delete_file))
}

#[tauri::command]
fn rom_update(db: State<Db>, id: String, update: library::RomUpdate) -> CommandResult<()> {
    with_db(&db, |conn| library::update_rom(conn, &id, update))
}

/// Asks for a folder and imports it on a worker thread, emitting `rom:import-progress` for each
/// file. The database lock is held only while a row is read or written, so the library stays
/// readable during a long import.
#[tauri::command]
async fn rom_scan(app: AppHandle) -> CommandResult<import::RomImportResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(dir) = storage::pick_folder(&app, "Choose a folder of games to import")? else {
            return Ok(import::RomImportResult::canceled());
        };
        let db = app.state::<Db>();
        let data_dir = app.state::<DataPaths>().data_dir().to_path_buf();
        if let Some(folder) = with_db(&db, |conn| {
            settings::adopt_library_path(conn, [dir.as_path()])
        })? {
            log::info!("Using {folder} as the library folder, found from the imported folder");
        }
        let library_root = with_db(&db, |conn| emulators::library_root(conn, &data_dir))?;
        let progress = |file: &str| {
            let status = import::ImportStatus {
                current_file: file.to_string(),
            };
            let _ = app.emit("rom:import-progress", status);
        };
        Ok(import::import_folder(
            &db.0,
            &dir,
            Path::new(&library_root),
            &progress,
        ))
    })
    .await
    .map_err(|err| err.to_string())?
}

/// Rescans the library folder on a worker thread: new files are imported and games whose files
/// are gone leave the library. Emits `rom:import-progress` like an import.
#[tauri::command]
async fn rom_refresh(app: AppHandle) -> CommandResult<import::RefreshResult> {
    blocking(move || {
        let db = app.state::<Db>();
        let data_dir = app.state::<DataPaths>().data_dir().to_path_buf();
        let library_root = with_db(&db, |conn| emulators::library_root(conn, &data_dir))?;
        let progress = |file: &str| {
            let status = import::ImportStatus {
                current_file: file.to_string(),
            };
            let _ = app.emit("rom:import-progress", status);
        };
        import::refresh_library(&db.0, Path::new(&library_root), &progress)
    })
    .await?
}

/// Asks for a patch file and applies it to the ROM, adding the result as a new library entry.
/// `None` means the picker was closed.
#[tauri::command]
async fn rom_patch(
    app: AppHandle,
    rom_id: String,
) -> CommandResult<api::ApiResult<Option<patch::PatchedRom>>> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(picked) = app
            .dialog()
            .file()
            .set_title("Choose a patch to apply")
            .add_filter("ROM patches", &["ips", "bps", "ups"])
            .add_filter("All Files", &["*"])
            .blocking_pick_file()
        else {
            return Ok(api::ApiResult::ok(None));
        };
        let result = picked
            .into_path()
            .map_err(|err| err.to_string())
            .and_then(|path| patch::patch_rom(&*lock(&app.state::<Db>())?, &rom_id, &path));
        Ok(match result {
            Ok(patched) => api::ApiResult::ok(Some(patched)),
            Err(err) => {
                log::warn!("Failed to patch ROM {rom_id}: {err}");
                api::ApiResult::fail(err.clone(), err)
            }
        })
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
fn rom_stats(db: State<Db>) -> CommandResult<library::RomStats> {
    with_db(&db, library::rom_stats)
}

#[tauri::command]
fn device_list(db: State<Db>) -> CommandResult<Vec<library::Device>> {
    with_db(&db, library::list_devices)
}

#[tauri::command]
fn device_list_profiles(db: State<Db>) -> CommandResult<Vec<profiles::DeviceProfile>> {
    with_db(&db, profiles::list)
}

#[tauri::command]
async fn device_list_storage(db: State<'_, Db>) -> CommandResult<Vec<devices::StorageDevice>> {
    let library = with_db(&db, |conn| settings::get_value(conn, "libraryPath"))?;
    let mut found = devices::list_storage(library.as_deref().map(Path::new));
    if cfg!(target_os = "android") {
        if let Ok(phone) = devices::this_phone(Path::new(ANDROID_SHARED_STORAGE)) {
            found.retain(|storage| storage.mount != phone.mount);
            found.insert(0, phone);
        }
    }
    Ok(found)
}

#[tauri::command]
async fn device_list_usb_phones() -> Vec<usb_phones::UsbPhone> {
    usb_phones::list()
}

#[tauri::command]
async fn device_pick_folder(app: AppHandle) -> CommandResult<Option<devices::StorageDevice>> {
    let Some(folder) = storage::pick_folder(&app, "Choose the folder to sync into")? else {
        return Ok(None);
    };
    devices::folder_device(&folder)
        .map(Some)
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn device_create(db: State<Db>, data: devices::NewDevice) -> CommandResult<library::Device> {
    let conn =
        db.0.lock()
            .map_err(|_| "The database lock is poisoned".to_string())?;
    devices::create(&conn, data).map_err(|err| format!("Failed to create device: {err}"))
}

/// Device updates were never implemented, so this resolves without a value.
#[tauri::command]
fn device_update(id: String, update: serde_json::Value) {
    let _ = (id, update);
}

#[tauri::command]
fn device_remove(
    db: State<Db>,
    sync: State<sync::SyncState>,
    id: String,
) -> CommandResult<api::ApiResult<()>> {
    with_db(&db, |conn| devices::remove(conn, &id, sync.is_syncing(&id)))
}

#[tauri::command]
fn device_check_mount(
    db: State<Db>,
    device_id: String,
) -> CommandResult<devices::DeviceMountStatus> {
    with_db(&db, |conn| devices::check_mount(conn, &device_id))
}

#[tauri::command]
async fn device_upload_profile(
    app: AppHandle,
) -> CommandResult<api::ApiResult<Option<profiles::DeviceProfile>>> {
    let Some(picked) = app
        .dialog()
        .file()
        .add_filter("JSON Files", &["json"])
        .add_filter("All Files", &["*"])
        .set_title("Select Device Profile JSON File")
        .blocking_pick_file()
    else {
        return Ok(api::ApiResult::ok(None));
    };
    let text = match picked
        .into_path()
        .map_err(|err| err.to_string())
        .and_then(|path| std::fs::read_to_string(path).map_err(|err| err.to_string()))
    {
        Ok(text) => text,
        Err(err) => {
            return Ok(api::ApiResult::fail(
                err,
                "An unexpected error occurred while uploading the profile.",
            ))
        }
    };
    let db = app.state::<Db>();
    with_db(&db, |conn| devices::add_profile(conn, &text)).map(|result| match result {
        api::ApiResult::Success { data, .. } => api::ApiResult::ok(Some(data)),
        api::ApiResult::Failure {
            error,
            user_message,
            ..
        } => api::ApiResult::fail(error, user_message),
    })
}

fn home_dir(app: &AppHandle) -> CommandResult<String> {
    app.path()
        .home_dir()
        .map(|dir| dir.to_string_lossy().into_owned())
        .map_err(|err| err.to_string())
}

/// The folder ES-DE expands `~` to: the home folder, or shared storage on Android, where ES-DE
/// keeps its `ES-DE` data folder and its default `ROMs` folder.
fn esde_home(app: &AppHandle) -> CommandResult<String> {
    if cfg!(target_os = "android") {
        return Ok(ANDROID_SHARED_STORAGE.to_string());
    }
    home_dir(app)
}

const ANDROID_SHARED_STORAGE: &str = "/storage/emulated/0";

/// Runs blocking work (copies, downloads, processes) off the main thread.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> CommandResult<T> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|err| err.to_string())
}

#[tauri::command]
async fn device_setup_steam_deck(
    app: AppHandle,
    device_id: String,
) -> CommandResult<emulators::steamos::deck::DeckResult> {
    let home = home_dir(&app)?;
    let (mount, systems) = with_db(&app.state::<Db>(), |conn| {
        let mount = devices::find(conn, &device_id)?
            .as_ref()
            .and_then(devices::mount_of)
            .map(String::from);
        let mut systems: Vec<String> = library::list_roms(conn)?
            .into_iter()
            .map(|rom| rom.system)
            .collect();
        systems.sort();
        systems.dedup();
        Ok((mount, systems))
    })?;
    blocking(move || emulators::steamos::deck::setup_steam_deck(mount.as_deref(), &systems, &home))
        .await
}

#[tauri::command]
async fn device_add_games_to_steam(
    app: AppHandle,
    device_id: String,
) -> CommandResult<emulators::steamos::deck::DeckResult> {
    let home = home_dir(&app)?;
    let data_dir = app.state::<DataPaths>().data_dir().to_path_buf();
    let (target, media_root) = with_db(&app.state::<Db>(), |conn| {
        let media_root =
            emulators::launch::join(&emulators::library_root(conn, &data_dir)?, "media");
        let Some(device) = devices::find(conn, &device_id)? else {
            return Ok((None, media_root));
        };
        let profile = profiles::list(conn)?
            .into_iter()
            .find(|profile| profile.id == device.profile_id);
        let target = match (devices::mount_of(&device), profile) {
            (Some(mount), Some(profile)) => {
                Some((mount.to_string(), profile, library::list_roms(conn)?))
            }
            _ => None,
        };
        Ok((target, media_root))
    })?;
    blocking(move || {
        let target =
            target.as_ref().map(
                |(mount, profile, roms)| emulators::steamos::deck::SteamTarget {
                    mount,
                    profile,
                    roms,
                },
            );
        emulators::steamos::deck::add_games_to_steam(target, &home, &media_root)
    })
    .await
}

#[tauri::command]
async fn sync_start(
    app: AppHandle,
    tag_ids: Vec<String>,
    device_id: String,
    options: sync::SyncOptions,
) -> CommandResult<sync::SyncStatus> {
    let home = esde_home(&app)?;
    blocking(move || {
        let state = app.state::<sync::SyncState>();
        let db = app.state::<Db>();
        let data_dir = app.state::<DataPaths>().data_dir().to_path_buf();
        let load = || {
            let conn = db
                .0
                .lock()
                .map_err(|_| sync::SyncError::new("Sync failed: The database lock is poisoned"))?;
            let library_root = emulators::library_root(&conn, &data_dir)
                .map_err(|err| sync::SyncError::new(format!("Sync failed: {err}")))?;
            sync::load_source(&conn, &device_id, &library_root, Path::new(&home))
        };
        let mut emit = |status: &sync::SyncStatus| {
            let _ = app.emit("sync:progress", status);
        };
        sync::run(&state, &device_id, &tag_ids, options, load, &mut emit)
    })
    .await?
    .map_err(|error| error.message)
}

fn device_saves(app: &AppHandle, device_id: &str) -> CommandResult<saves::DeviceSaves> {
    let data_dir = app.state::<DataPaths>().data_dir().to_path_buf();
    let db = app.state::<Db>();
    let conn = lock(&db)?;
    let library_root = emulators::library_root(&conn, &data_dir).map_err(|err| err.to_string())?;
    saves::load(&conn, device_id, &library_root)
}

#[tauri::command]
async fn saves_preview(app: AppHandle, device_id: String) -> CommandResult<saves::SavesReport> {
    blocking(move || {
        let device = device_saves(&app, &device_id)?;
        Ok(saves::preview(&device.folders, &device.mount))
    })
    .await?
}

#[tauri::command]
async fn saves_sync(
    app: AppHandle,
    sync: State<'_, sync::SyncState>,
    device_id: String,
) -> CommandResult<saves::SavesReport> {
    if sync.is_syncing(&device_id) {
        return Err("Wait for the sync to this device to finish".into());
    }
    blocking(move || {
        let device = device_saves(&app, &device_id)?;
        Ok(saves::sync(&device.folders, &device.mount))
    })
    .await?
}

#[tauri::command]
async fn saves_resolve(
    app: AppHandle,
    device_id: String,
    key: String,
    keep: saves::Keep,
) -> CommandResult<()> {
    blocking(move || {
        let device = device_saves(&app, &device_id)?;
        saves::resolve(&device.folders, &device.mount, &key, keep)
    })
    .await?
}

#[tauri::command]
fn sync_cancel(sync: State<sync::SyncState>) {
    sync.cancel();
}

fn emulator_host(app: &AppHandle) -> CommandResult<emulators::Host> {
    Ok(emulators::Host {
        home_dir: home_dir(app)?,
        app_data_dir: app
            .path()
            .app_data_dir()
            .map_err(|err| err.to_string())?
            .to_string_lossy()
            .into_owned(),
        data_dir: app.state::<DataPaths>().data_dir().to_path_buf(),
        cache_dir: app
            .path()
            .app_cache_dir()
            .map_err(|err| err.to_string())?
            .to_string_lossy()
            .into_owned(),
    })
}

#[tauri::command]
async fn emulator_play(app: AppHandle, rom_id: String) -> CommandResult<emulators::PlayResult> {
    let host = emulator_host(&app)?;
    #[cfg(target_os = "android")]
    let result = blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            Ok(emulators::play_on_android(conn, &rom_id, &host))
        })
    })
    .await??;
    #[cfg(not(target_os = "android"))]
    let result = {
        let ready = match with_db(&app.state::<Db>(), |conn| {
            Ok(emulators::prepare_play(conn, &rom_id, &host))
        })? {
            Ok(ready) => ready,
            Err(refused) => return Ok(refused),
        };
        blocking(move || emulators::play(ready)).await?
    };
    Ok(result)
}

fn emit_install_progress(
    app: &AppHandle,
    emulator_id: emulators::catalog::EmulatorId,
) -> impl FnMut(emulators::DownloadProgress) + '_ {
    move |progress| {
        let _ = app.emit(
            "emulator:install-progress",
            serde_json::json!({
                "emulatorId": emulator_id,
                "received": progress.received,
                "total": progress.total,
            }),
        );
    }
}

#[tauri::command]
async fn emulator_install(
    app: AppHandle,
    emulator_id: emulators::catalog::EmulatorId,
) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || {
        emulators::install(
            emulator_id,
            &host,
            &mut emit_install_progress(&app, emulator_id),
        )
    })
    .await
}

#[tauri::command]
async fn emulator_update(
    app: AppHandle,
    emulator_id: emulators::catalog::EmulatorId,
) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || {
        emulators::update(
            emulator_id,
            &host,
            &mut emit_install_progress(&app, emulator_id),
        )
    })
    .await
}

#[tauri::command]
async fn emulator_install_core(
    app: AppHandle,
    system: String,
) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || emulators::install_core(&system, &host)).await
}

#[tauri::command]
async fn emulator_give_system_files(
    app: AppHandle,
    system: String,
) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            Ok(emulators::give_system_files(conn, &system, &host))
        })
    })
    .await?
}

#[tauri::command]
fn setup_status(app: AppHandle) -> CommandResult<setup::SetupStatus> {
    Ok(setup::status(
        &home_dir(&app)?,
        Path::new(&esde_home(&app)?),
    ))
}

#[tauri::command]
fn setup_set_accept_button(app: AppHandle, button: setup::AcceptButton) -> CommandResult<()> {
    setup::set_accept_button(Path::new(&esde_home(&app)?), button).map_err(|err| err.to_string())
}

#[tauri::command]
async fn emulator_overview(app: AppHandle) -> CommandResult<emulators::EmulatorsOverview> {
    let home = home_dir(&app)?;
    blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            emulators::library_overview(conn, &home)
        })
    })
    .await?
}

#[tauri::command]
async fn apps_overview(app: AppHandle) -> CommandResult<Vec<apps::AppStatus>> {
    let home = home_dir(&app)?;
    blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            apps::library_overview(conn, &home)
        })
    })
    .await?
}

#[tauri::command]
async fn app_install(app: AppHandle, app_id: String) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || {
        apps::install(
            &app_id,
            &host,
            &mut |progress: emulators::DownloadProgress| {
                let _ = app.emit(
                    "app:install-progress",
                    serde_json::json!({
                        "appId": app_id,
                        "received": progress.received,
                        "total": progress.total,
                    }),
                );
            },
        )
    })
    .await
}

#[tauri::command]
async fn ports_overview(
    app: AppHandle,
) -> CommandResult<api::ApiResult<Vec<apps::recompa::PortStatus>>> {
    let cache_dir = std::path::PathBuf::from(emulator_host(&app)?.cache_dir);
    blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            Ok(match apps::ports_overview(conn, &cache_dir) {
                Ok(ports) => api::ApiResult::ok(ports),
                Err(error) => api::ApiResult::fail(
                    error,
                    "Couldn't load the port catalog. Check your connection and try again.",
                ),
            })
        })
    })
    .await?
}

#[tauri::command]
async fn port_install(app: AppHandle, port_id: String) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || {
        apps::install_port(
            &port_id,
            &host,
            &mut |progress: emulators::DownloadProgress| {
                let _ = app.emit(
                    "app:install-progress",
                    serde_json::json!({
                        "appId": port_id,
                        "received": progress.received,
                        "total": progress.total,
                    }),
                );
            },
        )
    })
    .await
}

fn library_systems_and_root(
    app: &AppHandle,
) -> CommandResult<(std::collections::BTreeSet<String>, String)> {
    let data_dir = app.state::<DataPaths>().data_dir().to_path_buf();
    with_db(&app.state::<Db>(), |conn| {
        let systems = library::list_roms(conn)?
            .into_iter()
            .map(|rom| rom.system)
            .collect();
        Ok((systems, emulators::library_root(conn, &data_dir)?))
    })
}

#[tauri::command]
async fn system_files_status(app: AppHandle) -> CommandResult<Vec<system_files::SystemFiles>> {
    let (systems, root) = library_systems_and_root(&app)?;
    blocking(move || system_files::status(&root, &systems)).await
}

#[tauri::command]
async fn system_files_add(
    app: AppHandle,
) -> CommandResult<api::ApiResult<Option<system_files::AddResult>>> {
    let (_, root) = library_systems_and_root(&app)?;
    let Some(picked) = app
        .dialog()
        .file()
        .set_title("Add BIOS, keys or firmware")
        .blocking_pick_files()
    else {
        return Ok(api::ApiResult::ok(None));
    };
    let paths: Vec<PathBuf> = picked
        .into_iter()
        .filter_map(|file| file.into_path().ok())
        .collect();
    blocking(move || match system_files::add(&root, &paths) {
        Ok(result) => api::ApiResult::ok(Some(result)),
        Err(err) => api::ApiResult::fail(
            err.to_string(),
            format!("Couldn't copy the files into your library: {err}"),
        ),
    })
    .await
}

#[tauri::command]
async fn install_game(app: AppHandle, rom_id: String) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    let ready = match with_db(&app.state::<Db>(), |conn| {
        Ok(emulators::prepare_install_game(conn, &rom_id, &host))
    })? {
        Ok(ready) => ready,
        Err(refused) => return Ok(refused),
    };
    blocking(move || emulators::install_game(ready)).await
}

#[tauri::command]
async fn install_remove(app: AppHandle, rom_id: String) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            Ok(emulators::remove_installed_game(conn, &rom_id, &host))
        })
    })
    .await?
}

#[tauri::command]
async fn install_list(app: AppHandle) -> CommandResult<Vec<String>> {
    let home = home_dir(&app)?;
    blocking(move || {
        with_db(&app.state::<Db>(), |conn| {
            emulators::installed_games(conn, &home)
        })
    })
    .await?
}

fn media_root(db: &State<Db>, paths: &DataPaths) -> CommandResult<PathBuf> {
    let library_path = with_db(db, |conn| settings::get_value(conn, "libraryPath"))?;
    Ok(media::media_root(library_path, paths.data_dir()))
}

type MediaJob = (Vec<media::MediaRom>, media::MediaDirs, Option<String>);

fn media_job(app: &AppHandle) -> CommandResult<MediaJob> {
    let db = app.state::<Db>();
    let paths = app.state::<DataPaths>();
    let home = home_dir(app)?;
    let roms = with_db(&db, media::list_roms)?;
    let installed = with_db(&db, |conn| emulators::installed_games(conn, &home))?;
    let library = media_root(&db, &paths)?;
    let app_data_media = media::media_root(None, paths.data_dir());
    let dirs = media::MediaDirs {
        old_media_roots: if library == app_data_media {
            vec![]
        } else {
            vec![app_data_media]
        },
        media_root: library,
        cache_dir: media::cache_dir(paths.data_dir()),
        local_media_root: PathBuf::from(installs::local_root(&home)).join("media"),
        installed: installed.into_iter().collect(),
    };
    let secrets = app.state::<Secrets>();
    let (_, key) =
        integrations::steam_grid_db_key(secrets.0.as_ref(), integrations::BUILT_IN_STEAMGRIDDB_KEY);
    Ok((roms, dirs, key))
}

async fn run_media_download(app: AppHandle) -> CommandResult<media::MediaDownloadStatus> {
    let (roms, dirs, key) = media_job(&app)?;
    let client = app.state::<reqwest::Client>().inner().clone();
    let status = media::download_library_media(&client, &roms, &dirs, key.as_deref(), |status| {
        if let Err(err) = app.emit("media:progress", status) {
            log::warn!("Could not send media progress: {err}");
        }
    })
    .await;
    Ok(status)
}

/// Downloads one ROM's missing media. True when the ROM ends up with a cover.
#[tauri::command]
async fn media_download_rom(app: AppHandle, rom_id: String) -> CommandResult<bool> {
    let (roms, dirs, key) = media_job(&app)?;
    let rom = roms
        .into_iter()
        .find(|rom| rom.id == rom_id)
        .ok_or_else(|| format!("No ROM with id {rom_id}"))?;
    let client = app.state::<reqwest::Client>().inner().clone();
    let status =
        media::download_library_media(&client, &[rom], &dirs, key.as_deref(), |_| {}).await;
    Ok(status.found == 1)
}

#[tauri::command]
async fn media_download(app: AppHandle) -> CommandResult<media::MediaDownloadStatus> {
    let run = {
        let state = app.state::<MediaDownload>();
        let mut running = state.0.lock().map_err(|err| err.to_string())?;
        running
            .get_or_insert_with(|| run_media_download(app.clone()).boxed().shared())
            .clone()
    };
    let result = run.await;
    if let Ok(mut running) = app.state::<MediaDownload>().0.lock() {
        running.take();
    }
    result
}

/// Where covers are read from: the master library, then the local library that installed games
/// were copied to, so their covers still show while the library drive is unplugged.
fn cover_roots(app: &AppHandle) -> CommandResult<Vec<PathBuf>> {
    let library = media_root(&app.state::<Db>(), &app.state::<DataPaths>())?;
    let local = PathBuf::from(installs::local_root(&home_dir(app)?)).join("media");
    Ok(vec![library, local])
}

#[tauri::command]
fn media_covers(app: AppHandle) -> CommandResult<HashMap<String, i64>> {
    let roms = with_db(&app.state::<Db>(), media::list_roms)?;
    Ok(media::list_covers(&roms, &cover_roots(&app)?))
}

#[tauri::command]
async fn media_choose_library_path(app: AppHandle) -> CommandResult<Option<String>> {
    let Some(path) = storage::pick_folder(&app, "Choose your library folder")? else {
        return Ok(None);
    };
    let path = settings::library_folder_of(&path)
        .unwrap_or(path)
        .to_string_lossy()
        .into_owned();
    with_db(&app.state::<Db>(), |conn| {
        settings::set_value(conn, "libraryPath", &path)
    })?;
    Ok(Some(path))
}

/// The plan the user is looking at, so apply runs exactly what they confirmed.
#[derive(Default)]
struct OrganizeState(Mutex<Option<organize::OrganizePlan>>);

fn library_folder(db: &Mutex<Connection>) -> CommandResult<PathBuf> {
    let conn = db
        .lock()
        .map_err(|_| "The database lock is poisoned".to_string())?;
    settings::get_value(&conn, "libraryPath")
        .map_err(|err| err.to_string())?
        .filter(|path| !path.is_empty())
        .map(PathBuf::from)
        .ok_or_else(|| "Choose your library folder first.".to_string())
}

/// Why the library folder can't be organized on this device, or `None` when it can.
fn organize_blocker(root: &Path) -> Option<String> {
    storage::reached_through_picker(root)
        .then(|| "Organize this drive from your computer.".to_string())
}

#[tauri::command]
fn organize_unavailable_reason(db: State<Db>) -> Option<String> {
    library_folder(&db.0)
        .ok()
        .and_then(|root| organize_blocker(&root))
}

#[tauri::command]
async fn organize_plan(app: AppHandle, rename: bool) -> CommandResult<organize::OrganizePlan> {
    tauri::async_runtime::spawn_blocking(move || {
        let db = app.state::<Db>();
        let root = library_folder(&db.0)?;
        if let Some(reason) = organize_blocker(&root) {
            return Err(reason);
        }
        if !root.is_dir() {
            return Err(format!("{} isn't connected.", root.display()));
        }
        let systems = with_db(&db, organize::db_systems)?;
        let id = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |elapsed| elapsed.as_millis())
            .to_string();
        let plan = organize::plan(&root, &systems, rename, id);
        let state = app.state::<OrganizeState>();
        *state.0.lock().map_err(|err| err.to_string())? = Some(plan.clone());
        Ok(plan)
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
async fn organize_apply(
    app: AppHandle,
    plan_id: String,
) -> CommandResult<organize::OrganizeResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let plan = app
            .state::<OrganizeState>()
            .0
            .lock()
            .map_err(|err| err.to_string())?
            .take()
            .filter(|plan| plan.id == plan_id)
            .ok_or_else(|| "This preview is out of date. Preview the changes again.".to_string())?;
        let db = app.state::<Db>();
        let root = PathBuf::from(&plan.root);
        let conn = lock(&db)?;
        organize::apply(&root, &plan, &conn).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
async fn organize_undo(app: AppHandle) -> CommandResult<organize::UndoResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let db = app.state::<Db>();
        let root = library_folder(&db.0)?;
        let conn = lock(&db)?;
        organize::undo(&root, &conn).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
fn organize_last(db: State<Db>) -> CommandResult<Option<organize::LastOrganize>> {
    Ok(library_folder(&db.0)
        .ok()
        .and_then(|root| organize::last(&root)))
}

#[tauri::command]
fn media_steam_grid_db_key_source(secrets: State<Secrets>) -> integrations::SteamGridDbKeySource {
    integrations::steam_grid_db_key(secrets.0.as_ref(), integrations::BUILT_IN_STEAMGRIDDB_KEY).0
}

#[tauri::command]
fn media_set_steam_grid_db_key(secrets: State<Secrets>, api_key: String) -> CommandResult<()> {
    integrations::set_steam_grid_db_key(secrets.0.as_ref(), &api_key)
}

#[tauri::command]
fn media_remove_steam_grid_db_key(db: State<Db>, secrets: State<Secrets>) -> CommandResult<()> {
    let conn = lock(&db)?;
    integrations::remove_steam_grid_db_key(&conn, secrets.0.as_ref())
}

/// Serves `pocketsync-media://localhost/cover/<rom id>` (`http://pocketsync-media.localhost/...`
/// on Windows and Android) from the library's media folder, so the renderer never sees a path.
fn cover_response(app: &AppHandle, request_path: &str) -> tauri::http::Response<Vec<u8>> {
    let not_found = || {
        tauri::http::Response::builder()
            .status(404)
            .body(Vec::new())
            .expect("a static response builds")
    };
    let Some(id) = request_path.strip_prefix("/cover/") else {
        return not_found();
    };
    let id = percent_encoding::percent_decode_str(id).decode_utf8_lossy();
    let rom = with_db(&app.state::<Db>(), |conn| media::find_rom(conn, &id))
        .ok()
        .flatten();
    let roots = cover_roots(app).unwrap_or_default();
    let bytes = rom.and_then(|rom| {
        roots.iter().find_map(|root| {
            let file = media::media_file_path(root, &rom, libretro::MediaKind::Covers);
            storage::read(&file).ok()
        })
    });
    match bytes {
        Some(bytes) => tauri::http::Response::builder()
            .header("Content-Type", "image/png")
            .header("Cache-Control", "max-age=31536000, immutable")
            .body(bytes)
            .expect("an image response builds"),
        None => not_found(),
    }
}

fn ra_config(
    db: &State<Db>,
    secrets: &State<Secrets>,
) -> CommandResult<integrations::RetroAchievementsConfig> {
    let conn = lock(db)?;
    integrations::get_retro_achievements(&conn, secrets.0.as_ref())?
        .ok_or_else(|| "RetroAchievements config not set".to_string())
}

#[tauri::command]
fn ra_set_config(
    db: State<Db>,
    secrets: State<Secrets>,
    config: integrations::RetroAchievementsConfig,
) -> CommandResult<()> {
    let conn = lock(&db)?;
    integrations::set_retro_achievements(&conn, secrets.0.as_ref(), &config)
}

#[tauri::command]
fn ra_get_config(
    db: State<Db>,
    secrets: State<Secrets>,
) -> CommandResult<Option<integrations::RetroAchievementsConfig>> {
    let conn = lock(&db)?;
    integrations::get_retro_achievements(&conn, secrets.0.as_ref())
}

#[tauri::command]
fn ra_remove_config(db: State<Db>, secrets: State<Secrets>) -> CommandResult<()> {
    let conn = lock(&db)?;
    integrations::remove_retro_achievements(&conn, secrets.0.as_ref())
}

#[tauri::command]
async fn ra_get_user_profile(
    db: State<'_, Db>,
    secrets: State<'_, Secrets>,
    client: State<'_, reqwest::Client>,
) -> CommandResult<serde_json::Value> {
    let auth = ra_config(&db, &secrets)?;
    retroachievements::get_user_profile(client.inner(), &auth).await
}

#[tauri::command]
async fn ra_get_game_info_and_user_progress(
    db: State<'_, Db>,
    secrets: State<'_, Secrets>,
    client: State<'_, reqwest::Client>,
    rom_hash: String,
) -> CommandResult<Option<serde_json::Value>> {
    let auth = ra_config(&db, &secrets)?;
    retroachievements::get_game_info_and_user_progress(client.inner(), &auth, &rom_hash).await
}

#[derive(Serialize)]
struct DialogResult {
    canceled: bool,
}

fn save_zip_dialog(
    app: &AppHandle,
    title: &str,
    filter: &str,
    file_name: String,
) -> Option<PathBuf> {
    let mut dialog = app
        .dialog()
        .file()
        .set_title(title)
        .set_file_name(file_name)
        .add_filter(filter, &["zip"])
        .add_filter("All Files", &["*"]);
    if let Ok(downloads) = app.path().download_dir() {
        dialog = dialog.set_directory(downloads);
    }
    dialog.blocking_save_file().and_then(|p| p.into_path().ok())
}

/// Relaunches after the library changes underneath the app, so the renderer starts clean.
fn restart_soon(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1500));
        app.restart();
    });
}

#[tauri::command]
async fn db_export_backup(app: AppHandle) -> CommandResult<DialogResult> {
    let name = format!("pocketsync-backup-{}.zip", backup::today());
    let Some(zip_path) = save_zip_dialog(&app, "Export Database Backup", "Pocketsync Backup", name)
    else {
        return Ok(DialogResult { canceled: true });
    };
    let db = app.state::<Db>();
    let conn = lock(&db)?;
    backup::create_backup_zip(&conn, &zip_path).inspect_err(|err| {
        log::error!("Failed to export database backup: {err}");
    })?;
    Ok(DialogResult { canceled: false })
}

#[tauri::command]
async fn db_import_backup(app: AppHandle) -> CommandResult<DialogResult> {
    let picked = app
        .dialog()
        .file()
        .set_title("Restore Database Backup")
        .add_filter("Pocketsync Backup", &["zip"])
        .add_filter("All Files", &["*"])
        .blocking_pick_file();
    let Some(zip_path) = picked.and_then(|p| p.into_path().ok()) else {
        return Ok(DialogResult { canceled: true });
    };
    {
        let db = app.state::<Db>();
        let mut conn = lock(&db)?;
        backup::restore_from_zip(&mut conn, &app.state::<DataPaths>().db_path, &zip_path)
            .inspect_err(|err| log::error!("Failed to restore database from zip: {err}"))?;
    }
    restart_soon(&app);
    Ok(DialogResult { canceled: false })
}

#[tauri::command]
async fn db_reset(app: AppHandle) -> CommandResult<()> {
    {
        let db = app.state::<Db>();
        let mut conn = lock(&db)?;
        backup::reset(&mut conn, &app.state::<DataPaths>().db_path)
            .inspect_err(|err| log::error!("Failed to reset database: {err}"))?;
    }
    restart_soon(&app);
    Ok(())
}

#[tauri::command]
async fn diagnostics_export_logs(app: AppHandle) -> CommandResult<DialogResult> {
    let name = format!("pocketsync-logs-{}.zip", backup::today());
    let Some(zip_path) = save_zip_dialog(&app, "Save Logs", "Zip Archive", name) else {
        return Ok(DialogResult { canceled: true });
    };
    let log_dir = app.path().app_log_dir().map_err(|err| err.to_string())?;
    let version = app.package_info().version.to_string();
    logs::export_logs_to_zip(&log_dir, &zip_path, &version)
        .inspect_err(|err| log::error!("Failed to export logs: {err}"))?;
    Ok(DialogResult { canceled: false })
}

/// Desktop development shares `.romie/romie.db` with `pnpm start`, so both builds open the same
/// library. A debug build on a phone cannot reach the checkout, so it uses the app data folder.
fn database_path(app: &tauri::App) -> PathBuf {
    if cfg!(all(debug_assertions, desktop)) {
        return PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../.romie/romie.db");
    }
    app.path()
        .app_data_dir()
        .expect("app data dir")
        .join("romie.db")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "android")]
    let builder = builder
        .plugin(storage::android::init())
        .plugin(emulators::android::plugin::init());
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_haptics::init())
        .manage(sync::SyncState::default())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .targets([
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir {
                        file_name: None,
                    }),
                ])
                .build(),
        )
        .register_asynchronous_uri_scheme_protocol("pocketsync-media", |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            let path = request.uri().path().to_string();
            tauri::async_runtime::spawn_blocking(move || {
                responder.respond(cover_response(&app, &path));
            });
        })
        .setup(|app| {
            let db_path = database_path(app);
            let crash_reporting = crash::reporting_enabled(&db_path);
            app.manage(CrashReporting(crash::init(crash_reporting)));

            let conn = db::open(&db_path)?;
            match library::prune_text_rows(&conn) {
                Ok(0) => {}
                Ok(pruned) => log::info!("Removed {pruned} text files imported as ROMs"),
                Err(err) => log::error!("Failed to prune text rows: {err}"),
            }
            match settings::adopt_library_path_from_roms(&conn) {
                Ok(Some(folder)) => log::info!("Using {folder} as the library folder"),
                Ok(None) => {}
                Err(err) => log::error!("Failed to find the library folder: {err}"),
            }
            app.manage(Db(Mutex::new(conn)));
            app.manage(DataPaths { db_path });
            #[cfg(not(target_os = "android"))]
            app.manage(Secrets(Box::new(secrets::Keyring)));
            #[cfg(target_os = "android")]
            app.manage(Secrets(Box::new(secrets::FileStore::new(
                app.path().app_data_dir()?.join("secrets.json"),
            ))));
            app.manage(http::client());
            app.manage(MediaDownload::default());
            #[cfg(not(target_os = "android"))]
            drive_watch::start(app.handle().clone());
            app.manage(OrganizeState::default());

            let window = app
                .config()
                .app
                .windows
                .iter()
                .find(|window| window.label == "main")
                .cloned()
                .expect("tauri.conf.json defines the main window");
            tauri::WebviewWindowBuilder::from_config(app.handle(), &window)?
                .initialization_script(crash::init_script(crash_reporting))
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            settings_get,
            settings_update,
            rom_list,
            rom_stats,
            rom_remove,
            rom_update,
            rom_scan,
            rom_refresh,
            rom_patch,
            device_list,
            device_list_profiles,
            device_list_storage,
            device_list_usb_phones,
            device_pick_folder,
            device_create,
            device_update,
            device_remove,
            device_check_mount,
            device_upload_profile,
            device_setup_steam_deck,
            device_add_games_to_steam,
            sync_start,
            sync_cancel,
            saves_preview,
            saves_sync,
            saves_resolve,
            emulator_play,
            emulator_install,
            emulator_update,
            emulator_overview,
            emulator_install_core,
            emulator_give_system_files,
            setup_status,
            setup_set_accept_button,
            apps_overview,
            app_install,
            ports_overview,
            port_install,
            install_game,
            system_files_status,
            system_files_add,
            install_remove,
            install_list,
            media_download,
            media_download_rom,
            media_covers,
            media_choose_library_path,
            organize_plan,
            organize_apply,
            organize_undo,
            organize_last,
            organize_unavailable_reason,
            media_steam_grid_db_key_source,
            media_set_steam_grid_db_key,
            media_remove_steam_grid_db_key,
            ra_set_config,
            ra_get_config,
            ra_remove_config,
            ra_get_user_profile,
            ra_get_game_info_and_user_progress,
            db_export_backup,
            db_import_backup,
            db_reset,
            diagnostics_export_logs
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Pocketsync");
}
