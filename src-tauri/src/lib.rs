mod archive;
mod db;
mod gamedb;
mod import;
mod library;
mod profiles;
mod rhash;
mod rom_names;
mod settings;
mod systems;

use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

struct Db(Mutex<Connection>);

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
        .setup(|app| {
            let conn = db::open(&database_path(app))?;
            app.manage(Db(Mutex::new(conn)));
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
            device_list_profiles
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Pocketsync");
}
