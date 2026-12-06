mod api;
mod archive;
mod db;
mod devices;
mod emulators;
mod gamedb;
mod import;
mod library;
mod profiles;
mod rhash;
mod rom_names;
mod settings;
mod sync;
mod systems;

use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

struct Db(Mutex<Connection>);

/// The folder that holds romie.db, the Electron build's `getDatabaseBaseDir`.
struct DataDir(PathBuf);

type CommandResult<T> = Result<T, String>;

fn with_db<T>(
    db: &State<Db>,
    query: impl FnOnce(&Connection) -> rusqlite::Result<T>,
) -> CommandResult<T> {
    let conn =
        db.0.lock()
            .map_err(|_| "The database lock is poisoned".to_string())?;
    query(&conn).map_err(|err| err.to_string())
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

#[tauri::command]
fn rom_list(db: State<Db>) -> CommandResult<Vec<library::Rom>> {
    with_db(&db, library::list_roms)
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
        let Some(folder) = app.dialog().file().blocking_pick_folder() else {
            return Ok(import::RomImportResult::canceled());
        };
        let dir = folder.into_path().map_err(|err| err.to_string())?;
        let db = app.state::<Db>();
        let progress = |file: &str| {
            let status = import::ImportStatus {
                current_file: file.to_string(),
            };
            let _ = app.emit("rom:import-progress", status);
        };
        Ok(import::import_folder(&db.0, &dir, &progress))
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
async fn device_list_storage() -> Vec<devices::StorageDevice> {
    devices::list_storage()
}

#[tauri::command]
async fn device_pick_folder(app: AppHandle) -> CommandResult<Option<devices::StorageDevice>> {
    let Some(picked) = app
        .dialog()
        .file()
        .set_title("Choose the folder to sync into")
        .blocking_pick_folder()
    else {
        return Ok(None);
    };
    let folder = picked.into_path().map_err(|err| err.to_string())?;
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

/// The Electron build never implemented device updates and resolves without a value; this matches it.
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
    let data_dir = app.state::<DataDir>().0.clone();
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
    blocking(move || {
        let state = app.state::<sync::SyncState>();
        let db = app.state::<Db>();
        let load = || {
            let conn = db
                .0
                .lock()
                .map_err(|_| sync::SyncError::new("Sync failed: The database lock is poisoned"))?;
            sync::load_source(&conn, &device_id)
        };
        let mut emit = |status: &sync::SyncStatus| {
            let _ = app.emit("sync:progress", status);
        };
        sync::run(&state, &device_id, &tag_ids, options, load, &mut emit)
    })
    .await?
    .map_err(|error| error.message)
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
        data_dir: app.state::<DataDir>().0.clone(),
    })
}

#[tauri::command]
async fn emulator_play(app: AppHandle, rom_id: String) -> CommandResult<api::ApiResult<()>> {
    let host = emulator_host(&app)?;
    let ready = match with_db(&app.state::<Db>(), |conn| {
        Ok(emulators::prepare_play(conn, &rom_id, &host))
    })? {
        Ok(ready) => ready,
        Err(refused) => return Ok(refused),
    };
    blocking(move || emulators::play(ready)).await
}

#[tauri::command]
async fn emulator_install(
    app: AppHandle,
    emulator_id: emulators::catalog::EmulatorId,
) -> CommandResult<api::ApiResult<()>> {
    let home = home_dir(&app)?;
    blocking(move || emulators::install(emulator_id, &home)).await
}

/// Development shares `.romie/romie.db` with `pnpm start`, so both builds open the same library.
fn database_path(app: &tauri::App) -> PathBuf {
    if cfg!(debug_assertions) {
        return PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../.romie/romie.db");
    }
    app.path()
        .app_data_dir()
        .expect("app data dir")
        .join("romie.db")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(sync::SyncState::default())
        .setup(|app| {
            let path = database_path(app);
            let conn = db::open(&path)?;
            app.manage(Db(Mutex::new(conn)));
            app.manage(DataDir(
                path.parent().map(PathBuf::from).unwrap_or_default(),
            ));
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
            device_list,
            device_list_profiles,
            device_list_storage,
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
            emulator_play,
            emulator_install
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Pocketsync");
}
