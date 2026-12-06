mod db;
mod library;
mod profiles;
mod settings;

use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{Manager, State};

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
            device_list,
            device_list_profiles
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Pocketsync");
}
