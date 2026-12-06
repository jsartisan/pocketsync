mod backup;
mod crash;
mod db;
mod http;
mod integrations;
mod library;
mod libretro;
mod logs;
mod media;
mod profiles;
mod retroachievements;
mod secrets;
mod settings;
mod steamgriddb;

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

fn media_root(db: &State<Db>, paths: &DataPaths) -> CommandResult<PathBuf> {
    let library_path = with_db(db, |conn| settings::get_value(conn, "libraryPath"))?;
    Ok(media::media_root(library_path, paths.data_dir()))
}

async fn run_media_download(app: AppHandle) -> CommandResult<media::MediaDownloadStatus> {
    let (roms, dirs, key) = {
        let db = app.state::<Db>();
        let paths = app.state::<DataPaths>();
        let roms = with_db(&db, media::list_roms)?;
        let dirs = media::MediaDirs {
            media_root: media_root(&db, &paths)?,
            cache_dir: media::cache_dir(paths.data_dir()),
        };
        let secrets = app.state::<Secrets>();
        let (_, key) = integrations::steam_grid_db_key(
            secrets.0.as_ref(),
            integrations::BUILT_IN_STEAMGRIDDB_KEY,
        );
        (roms, dirs, key)
    };
    let client = app.state::<reqwest::Client>().inner().clone();
    let status = media::download_library_media(&client, &roms, &dirs, key.as_deref(), |status| {
        if let Err(err) = app.emit("media:progress", status) {
            log::warn!("Could not send media progress: {err}");
        }
    })
    .await;
    Ok(status)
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

#[tauri::command]
fn media_covers(db: State<Db>, paths: State<DataPaths>) -> CommandResult<HashMap<String, i64>> {
    let roms = with_db(&db, media::list_roms)?;
    Ok(media::list_covers(&roms, &media_root(&db, &paths)?))
}

#[tauri::command]
async fn media_choose_library_path(app: AppHandle) -> CommandResult<Option<String>> {
    let picked = app
        .dialog()
        .file()
        .set_title("Choose your library folder")
        .blocking_pick_folder();
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    let path = path.to_string_lossy().into_owned();
    with_db(&app.state::<Db>(), |conn| {
        settings::set_value(conn, "libraryPath", &path)
    })?;
    Ok(Some(path))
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
    let db = app.state::<Db>();
    let paths = app.state::<DataPaths>();
    let file = with_db(&db, |conn| media::find_rom(conn, &id))
        .ok()
        .flatten()
        .and_then(|rom| {
            let root = media_root(&db, &paths).ok()?;
            Some(media::media_file_path(
                &root,
                &rom,
                libretro::MediaKind::Covers,
            ))
        });
    match file.and_then(|file| std::fs::read(file).ok()) {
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

/// Electron relaunches after the library changes underneath it, so the renderer starts clean.
fn restart_soon(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1500));
        app.restart();
    });
}

#[tauri::command]
async fn db_export_backup(app: AppHandle) -> CommandResult<DialogResult> {
    let name = format!("romie-backup-{}.zip", backup::today());
    let Some(zip_path) = save_zip_dialog(&app, "Export Database Backup", "ROMie Backup", name)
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
        .add_filter("ROMie Backup", &["zip"])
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
    let name = format!("romie-logs-{}.zip", backup::today());
    let Some(zip_path) = save_zip_dialog(&app, "Save Logs", "Zip Archive", name) else {
        return Ok(DialogResult { canceled: true });
    };
    let log_dir = app.path().app_log_dir().map_err(|err| err.to_string())?;
    let version = app.package_info().version.to_string();
    logs::export_logs_to_zip(&log_dir, &zip_path, &version)
        .inspect_err(|err| log::error!("Failed to export logs: {err}"))?;
    Ok(DialogResult { canceled: false })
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
            app.manage(Db(Mutex::new(conn)));
            app.manage(DataPaths { db_path });
            app.manage(Secrets(Box::new(secrets::Keyring)));
            app.manage(http::client());
            app.manage(MediaDownload::default());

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
            device_list,
            device_list_profiles,
            media_download,
            media_covers,
            media_choose_library_path,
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
