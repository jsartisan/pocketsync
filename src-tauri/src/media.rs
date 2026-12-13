//! The library's media folder: covers, screenshots and title screens from libretro-thumbnails,
//! and Steam library art from SteamGridDB, laid out the way ES-DE reads them.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use futures_util::StreamExt;
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::http::Http;
use crate::libretro::{self, file_stem, MediaKind, RomNames, ThumbnailIndex};
use crate::steamgriddb::{self, SteamGridDbError};

const INDEX_MAX_AGE_MS: u128 = 7 * 24 * 60 * 60 * 1000;
const CONCURRENCY: usize = 4;

/// The `roms` columns media code reads.
#[derive(Debug, Clone)]
pub struct MediaRom {
    pub id: String,
    pub system: String,
    pub filename: String,
    pub rom_filename: String,
    pub display_name: String,
    pub region: String,
}

impl MediaRom {
    fn names(&self) -> RomNames<'_> {
        RomNames {
            filename: &self.filename,
            rom_filename: &self.rom_filename,
            display_name: &self.display_name,
            region: &self.region,
        }
    }

    /// ES-DE names media after the game file without its extension.
    pub fn base_name(&self) -> String {
        file_stem(&self.filename)
    }
}

const SELECT_ROMS: &str = "SELECT id, system, filename, romFilename, displayName, region FROM roms";

fn media_rom(row: &rusqlite::Row) -> rusqlite::Result<MediaRom> {
    Ok(MediaRom {
        id: row.get(0)?,
        system: row.get(1)?,
        filename: row.get(2)?,
        rom_filename: row.get(3)?,
        display_name: row.get(4)?,
        region: row.get(5)?,
    })
}

pub fn list_roms(conn: &Connection) -> rusqlite::Result<Vec<MediaRom>> {
    let mut stmt = conn.prepare(SELECT_ROMS)?;
    let rows = stmt.query_map([], media_rom)?;
    rows.collect()
}

pub fn find_rom(conn: &Connection, id: &str) -> rusqlite::Result<Option<MediaRom>> {
    conn.query_row(&format!("{SELECT_ROMS} WHERE id = ?1"), [id], media_rom)
        .optional()
}

/// `<library>/media`: the Emulation folder picked in Preferences, or `<data dir>/library` until then.
pub fn media_root(library_path: Option<String>, data_dir: &Path) -> PathBuf {
    library_path
        .filter(|path| !path.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| data_dir.join("library"))
        .join("media")
}

pub fn cache_dir(data_dir: &Path) -> PathBuf {
    data_dir.join("cache").join("libretro-thumbnails")
}

pub fn media_file_path(media_root: &Path, rom: &MediaRom, kind: MediaKind) -> PathBuf {
    media_root
        .join(crate::systems::esde_folder(&rom.system))
        .join(kind.folder())
        .join(format!("{}.png", rom.base_name()))
}

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct SteamStatus {
    pub found: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// Progress of a cover download run. `missing` holds the IDs of ROMs no cover was found for.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct MediaDownloadStatus {
    pub total: usize,
    pub processed: usize,
    pub found: usize,
    pub missing: Vec<String>,
    pub steam: Option<SteamStatus>,
    /// The first failure, such as a cover that couldn't be saved to the library drive.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct CachedIndex {
    fetched_at: u128,
    names: Vec<String>,
}

#[derive(Deserialize)]
struct Tree {
    tree: Vec<TreeEntry>,
}

#[derive(Deserialize)]
struct TreeEntry {
    path: String,
    #[serde(default)]
    sha: String,
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or_default()
}

async fn fetch_tree(http: &impl Http, playlist: &str, tree: &str) -> Result<Tree, String> {
    let response = http.get(&libretro::tree_url(playlist, tree), None).await?;
    if !response.ok() {
        return Err(format!(
            "GitHub answered {} for {playlist}",
            response.status
        ));
    }
    serde_json::from_slice(&response.body).map_err(|err| err.to_string())
}

async fn fetch_boxart_names(http: &impl Http, playlist: &str) -> Result<Vec<String>, String> {
    let root = fetch_tree(http, playlist, "master").await?;
    let Some(folder) = root
        .tree
        .into_iter()
        .find(|entry| entry.path == libretro::BOXART_FOLDER)
    else {
        return Ok(Vec::new());
    };
    let listing = fetch_tree(http, playlist, &folder.sha).await?;
    Ok(listing
        .tree
        .into_iter()
        .filter_map(|entry| entry.path.strip_suffix(".png").map(String::from))
        .collect())
}

/// The playlist's box-art names, cached for a week. None when GitHub can't be reached or rate
/// limits us (60 calls an hour without a token); matching then falls back to exact names.
async fn load_index(http: &impl Http, playlist: &str, cache_dir: &Path) -> Option<ThumbnailIndex> {
    let cache_file = cache_dir.join(format!("{}.json", libretro::thumbnail_name(playlist)));
    let cached: Option<CachedIndex> = std::fs::read(&cache_file)
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok());
    if let Some(cached) = &cached {
        if now_ms().saturating_sub(cached.fetched_at) < INDEX_MAX_AGE_MS {
            return Some(ThumbnailIndex::new(cached.names.clone()));
        }
    }
    match fetch_boxart_names(http, playlist).await {
        Ok(names) => {
            let fresh = CachedIndex {
                fetched_at: now_ms(),
                names,
            };
            let saved = std::fs::create_dir_all(cache_dir).and_then(|()| {
                std::fs::write(&cache_file, serde_json::to_vec(&fresh).unwrap_or_default())
            });
            if let Err(err) = saved {
                log::warn!("Could not cache libretro thumbnails for {playlist}: {err}");
            }
            Some(ThumbnailIndex::new(fresh.names))
        }
        Err(err) => {
            log::warn!("Could not list libretro thumbnails for {playlist}: {err}");
            cached.map(|cached| ThumbnailIndex::new(cached.names))
        }
    }
}

pub use crate::storage::write_atomically;

async fn download_to(http: &impl Http, url: &str, file: &Path) -> Result<bool, String> {
    let response = http.get(url, None).await?;
    if !response.ok() {
        return Ok(false);
    }
    write_atomically(file, &response.body).map_err(|err| err.to_string())?;
    Ok(true)
}

/// Downloads every missing image for one ROM. True when the ROM ends up with a cover.
async fn download_rom_media(
    http: &impl Http,
    rom: &MediaRom,
    media_root: &Path,
    indexes: &HashMap<&str, Option<ThumbnailIndex>>,
) -> Result<bool, String> {
    let cover = media_file_path(media_root, rom, MediaKind::Covers);
    if crate::storage::exists(&cover) {
        return Ok(true);
    }
    for playlist in libretro::playlists(&rom.system) {
        let names = match indexes.get(playlist).and_then(Option::as_ref) {
            Some(index) => index.find(&rom.names()).into_iter().collect(),
            None => libretro::candidate_names(&rom.names()),
        };
        for name in names {
            let url = libretro::thumbnail_url(playlist, MediaKind::Covers, &name);
            if !download_to(http, &url, &cover).await? {
                continue;
            }
            for kind in [MediaKind::Screenshots, MediaKind::Titlescreens] {
                let file = media_file_path(media_root, rom, kind);
                if crate::storage::exists(&file) {
                    continue;
                }
                download_to(http, &libretro::thumbnail_url(playlist, kind, &name), &file).await?;
            }
            return Ok(true);
        }
    }
    Ok(false)
}

pub struct MediaDirs {
    /// `<library>/media`, where every image is saved first.
    pub media_root: PathBuf,
    pub cache_dir: PathBuf,
    /// This device's local library media folder. Games installed here get a copy of their
    /// images, so the covers still show while the library drive is unplugged.
    pub local_media_root: PathBuf,
    /// IDs of the games installed on this device.
    pub installed: HashSet<String>,
    /// Media folders images were saved to before the library folder was known, such as the app
    /// data folder. Their images are copied into the library.
    pub old_media_roots: Vec<PathBuf>,
}

impl MediaDirs {
    /// Where to save a game's new images: the library, or this device's copy while the library
    /// drive is unplugged and the game is installed here.
    fn save_root(&self, rom: &MediaRom) -> &Path {
        let library_reachable = self.media_root.parent().is_some_and(crate::storage::exists);
        if !library_reachable && self.installed.contains(&rom.id) {
            return &self.local_media_root;
        }
        &self.media_root
    }

    /// Copies the game's images into the library from older media folders, then into this
    /// device's copy when the game is installed here. A folder that can't be written, such as an
    /// unplugged library drive, is skipped.
    fn spread_media(&self, rom: &MediaRom) {
        let library = [self.media_root.clone()];
        copy_missing_media(rom, &self.old_media_roots, &library);
        if self.installed.contains(&rom.id) {
            let sources: Vec<PathBuf> = library
                .into_iter()
                .chain(self.old_media_roots.clone())
                .collect();
            copy_missing_media(rom, &sources, std::slice::from_ref(&self.local_media_root));
        }
    }
}

/// Copies each image of the game that a target folder lacks from the first source folder that
/// has it.
fn copy_missing_media(rom: &MediaRom, sources: &[PathBuf], targets: &[PathBuf]) {
    for kind in MediaKind::ALL {
        for target in targets {
            let to = media_file_path(target, rom, kind);
            if crate::storage::exists(&to) {
                continue;
            }
            let bytes = sources
                .iter()
                .filter(|source| *source != target)
                .find_map(|source| crate::storage::read(&media_file_path(source, rom, kind)).ok());
            let Some(bytes) = bytes else {
                continue;
            };
            if let Err(err) = write_atomically(&to, &bytes) {
                log::warn!(
                    "Could not copy the {} of {} to {}: {err}",
                    kind.folder(),
                    rom.filename,
                    target.display()
                );
            }
        }
    }
}

/// Fills the library's media folder from libretro-thumbnails, plus Steam library art from
/// SteamGridDB when a key is given. A game libretro-thumbnails lacks, such as every Switch game,
/// takes its Steam grid art as its cover. Images already on disk are kept, so a second run only
/// fetches what is still missing.
pub async fn download_library_media(
    http: &impl Http,
    roms: &[MediaRom],
    dirs: &MediaDirs,
    steam_key: Option<&str>,
    on_progress: impl Fn(&MediaDownloadStatus) + Sync,
) -> MediaDownloadStatus {
    let status = Mutex::new(MediaDownloadStatus {
        total: roms.len(),
        steam: steam_key.map(|_| SteamStatus::default()),
        ..Default::default()
    });
    on_progress(&status.lock().unwrap());

    let mut indexes: HashMap<&str, Option<ThumbnailIndex>> = HashMap::new();
    for rom in roms {
        for playlist in libretro::playlists(&rom.system) {
            if !indexes.contains_key(playlist) {
                let index = load_index(http, playlist, &dirs.cache_dir).await;
                indexes.insert(playlist, index);
            }
        }
    }

    let steam_rejected = AtomicBool::new(false);
    futures_util::stream::iter(roms)
        .for_each_concurrent(CONCURRENCY, |rom| {
            let (indexes, status, steam_rejected, on_progress) =
                (&indexes, &status, &steam_rejected, &on_progress);
            async move {
                dirs.spread_media(rom);
                let save_root = dirs.save_root(rom);
                let found = download_rom_media(http, rom, save_root, indexes)
                    .await
                    .unwrap_or_else(|err| {
                        log::warn!("Media download failed for {}: {err}", rom.filename);
                        status.lock().unwrap().error.get_or_insert(err);
                        false
                    });
                let mut steam_kinds = 0;
                let mut steam_error = None;
                if let Some(key) = steam_key.filter(|_| !steam_rejected.load(Ordering::SeqCst)) {
                    match steamgriddb::download_steam_art(http, key, rom, save_root).await {
                        Ok(kinds) => steam_kinds = kinds,
                        Err(SteamGridDbError::Auth) => {
                            steam_rejected.store(true, Ordering::SeqCst);
                            steam_error = Some(SteamGridDbError::Auth.to_string());
                        }
                        Err(SteamGridDbError::Other(err)) => {
                            log::warn!("Steam art download failed for {}: {err}", rom.filename);
                        }
                    }
                }
                let found = found || steamgriddb::cover_from_grid(save_root, rom);
                dirs.spread_media(rom);
                let mut status = status.lock().unwrap();
                if let Some(steam) = status.steam.as_mut() {
                    if steam_kinds > 0 {
                        steam.found += 1;
                    }
                    if steam_error.is_some() {
                        steam.error = steam_error;
                    }
                }
                status.processed += 1;
                if found {
                    status.found += 1;
                } else {
                    status.missing.push(rom.id.clone());
                }
                on_progress(&status);
            }
        })
        .await;

    let status = status.into_inner().unwrap();
    log::info!(
        "Media download finished: {} of {} games have covers",
        status.found,
        status.total
    );
    status
}

/// Each ROM with a cover on disk, mapped to the cover's modified time so a new file busts caches.
/// The first media root with the cover wins.
pub fn list_covers(roms: &[MediaRom], media_roots: &[PathBuf]) -> HashMap<String, i64> {
    let mut folders: HashMap<PathBuf, HashMap<String, i64>> = HashMap::new();
    let mut covers = HashMap::new();
    for rom in roms {
        for media_root in media_roots {
            let file = media_file_path(media_root, rom, MediaKind::Covers);
            let (Some(dir), Some(name)) = (file.parent(), file.file_name()) else {
                continue;
            };
            let files = folders
                .entry(dir.to_path_buf())
                .or_insert_with(|| read_cover_folder(dir));
            if let Some(mtime) = files.get(name.to_string_lossy().as_ref()) {
                covers.insert(rom.id.clone(), *mtime);
                break;
            }
        }
    }
    covers
}

fn read_cover_folder(dir: &Path) -> HashMap<String, i64> {
    let Ok(entries) = crate::storage::read_dir_entries(dir) else {
        return HashMap::new();
    };
    entries
        .into_iter()
        .filter(|entry| entry.name.ends_with(".png"))
        .filter_map(|entry| Some((entry.name, entry.modified_ms?)))
        .collect()
}

#[cfg(test)]
pub mod tests {
    use std::collections::HashMap;
    use std::sync::Mutex;

    use super::*;
    use crate::http::Response;

    /// Answers GET requests from a table of URL to (status, body), recording each request.
    #[derive(Default)]
    pub struct FakeHttp {
        pub routes: HashMap<String, (u16, Vec<u8>)>,
        pub requests: Mutex<Vec<String>>,
        pub bearer: Option<String>,
    }

    impl FakeHttp {
        pub fn route(mut self, url: &str, status: u16, body: impl Into<Vec<u8>>) -> Self {
            self.routes.insert(url.into(), (status, body.into()));
            self
        }

        pub fn requests(&self) -> Vec<String> {
            self.requests.lock().unwrap().clone()
        }
    }

    impl Http for FakeHttp {
        async fn get(&self, url: &str, bearer: Option<&str>) -> Result<Response, String> {
            self.requests.lock().unwrap().push(url.into());
            if url.starts_with("https://www.steamgriddb.com/") && bearer != self.bearer.as_deref() {
                return Ok(Response {
                    status: 401,
                    body: Vec::new(),
                });
            }
            let (status, body) = self.routes.get(url).cloned().unwrap_or((404, Vec::new()));
            Ok(Response { status, body })
        }
    }

    const SNES_TREE: &str = "https://api.github.com/repos/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/git/trees/";
    const RAW: &str = "https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/";

    fn fake_github(files: &[(&str, &str)], boxarts: &[&str]) -> FakeHttp {
        let listing = serde_json::json!({
            "tree": boxarts.iter().map(|n| serde_json::json!({ "path": format!("{n}.png") })).collect::<Vec<_>>()
        });
        let mut http = FakeHttp::default()
            .route(
                &format!("{SNES_TREE}master"),
                200,
                r#"{"tree":[{"path":"Named_Boxarts","sha":"abc"}]}"#,
            )
            .route(&format!("{SNES_TREE}abc"), 200, listing.to_string());
        for (path, body) in files {
            let (folder, name) = path.split_once('/').unwrap();
            let url = format!("{RAW}{folder}/{}", libretro::encode_uri_component(name));
            http = http.route(&url, 200, *body);
        }
        http
    }

    pub fn rom(id: &str, filename: &str, display_name: &str) -> MediaRom {
        MediaRom {
            id: id.into(),
            system: "snes".into(),
            filename: filename.into(),
            rom_filename: filename.into(),
            display_name: display_name.into(),
            region: "USA".into(),
        }
    }

    fn dirs(dir: &Path) -> MediaDirs {
        MediaDirs {
            media_root: dir.join("media"),
            cache_dir: dir.join("cache"),
            local_media_root: dir.join("local/media"),
            installed: HashSet::new(),
            old_media_roots: vec![],
        }
    }

    fn run(http: &FakeHttp, roms: &[MediaRom], dir: &Path) -> MediaDownloadStatus {
        tauri::async_runtime::block_on(download_library_media(http, roms, &dirs(dir), None, |_| {}))
    }

    #[test]
    fn saves_each_image_under_the_esde_folder_named_after_the_rom_file() {
        let dir = tempfile::tempdir().unwrap();
        let http = fake_github(
            &[
                ("Named_Boxarts/Super Mario World (USA).png", "box"),
                ("Named_Snaps/Super Mario World (USA).png", "snap"),
                ("Named_Titles/Super Mario World (USA).png", "title"),
            ],
            &["Super Mario World (USA)"],
        );
        let roms = [
            rom("1", "smw.zip", "Super Mario World"),
            rom("2", "homebrew.sfc", "Homebrew"),
        ];

        let result = run(&http, &roms, dir.path());

        assert_eq!((result.total, result.processed, result.found), (2, 2, 1));
        assert_eq!(result.missing, ["2"]);
        let snes = dir.path().join("media/snes");
        let read = |p: &str| std::fs::read_to_string(snes.join(p)).unwrap();
        assert_eq!(read("covers/smw.png"), "box");
        assert_eq!(read("screenshots/smw.png"), "snap");
        assert_eq!(read("titlescreens/smw.png"), "title");
        let covers = list_covers(&roms, &[dir.path().join("media")]);
        assert_eq!(covers.keys().collect::<Vec<_>>(), ["1"]);
    }

    fn installed_dirs(dir: &Path) -> MediaDirs {
        MediaDirs {
            installed: HashSet::from(["1".to_string()]),
            old_media_roots: vec![dir.join("app-data/media")],
            ..dirs(dir)
        }
    }

    fn run_with(http: &FakeHttp, roms: &[MediaRom], dirs: &MediaDirs) -> MediaDownloadStatus {
        tauri::async_runtime::block_on(download_library_media(http, roms, dirs, None, |_| {}))
    }

    const SMW_BOXART: [(&str, &str); 1] = [("Named_Boxarts/Super Mario World (USA).png", "box")];

    #[test]
    fn saves_an_installed_games_cover_in_the_library_and_on_this_device() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(dir.path().join("media")).unwrap();
        let http = fake_github(&SMW_BOXART, &["Super Mario World (USA)"]);
        let roms = [
            rom("1", "smw.zip", "Super Mario World"),
            rom("2", "Super Mario World (USA).sfc", "Super Mario World"),
        ];

        let result = run_with(&http, &roms, &installed_dirs(dir.path()));

        assert_eq!(result.found, 2);
        let read = |p: &str| std::fs::read_to_string(dir.path().join(p)).unwrap();
        assert_eq!(read("media/snes/covers/smw.png"), "box");
        assert_eq!(read("local/media/snes/covers/smw.png"), "box");
        assert!(!dir
            .path()
            .join("local/media/snes/covers/Super Mario World (USA).png")
            .exists());
    }

    #[test]
    fn moves_covers_saved_in_the_app_data_folder_into_the_library_without_fetching() {
        let dir = tempfile::tempdir().unwrap();
        let old = dir.path().join("app-data/media/snes/covers");
        std::fs::create_dir_all(&old).unwrap();
        std::fs::write(old.join("smw.png"), "old box").unwrap();
        let http = fake_github(&SMW_BOXART, &["Super Mario World (USA)"]);

        let result = run_with(
            &http,
            &[rom("1", "smw.zip", "Super Mario World")],
            &installed_dirs(dir.path()),
        );

        assert_eq!(result.found, 1);
        let read = |p: &str| std::fs::read_to_string(dir.path().join(p)).unwrap();
        assert_eq!(read("media/snes/covers/smw.png"), "old box");
        assert_eq!(read("local/media/snes/covers/smw.png"), "old box");
        assert!(
            !http
                .requests()
                .iter()
                .any(|url| url.contains("Named_Boxarts/")),
            "{:?}",
            http.requests()
        );
    }

    #[test]
    fn saves_an_installed_games_cover_on_this_device_while_the_library_drive_is_unplugged() {
        let dir = tempfile::tempdir().unwrap();
        let dirs = MediaDirs {
            media_root: dir.path().join("Volumes/SSD/Emulation/media"),
            ..installed_dirs(dir.path())
        };
        let http = fake_github(&SMW_BOXART, &["Super Mario World (USA)"]);

        let result = run_with(&http, &[rom("1", "smw.zip", "Super Mario World")], &dirs);

        assert_eq!((result.found, result.error), (1, None));
        assert!(dir.path().join("local/media/snes/covers/smw.png").exists());
        assert!(!dir.path().join("Volumes").exists());
    }

    #[test]
    fn lists_a_cover_from_the_local_library_while_the_master_library_is_unplugged() {
        let dir = tempfile::tempdir().unwrap();
        let (library, local) = (dir.path().join("SSD/media"), dir.path().join("local/media"));
        std::fs::create_dir_all(local.join("snes/covers")).unwrap();
        std::fs::write(local.join("snes/covers/smw.png"), "box").unwrap();
        let roms = [
            rom("1", "smw.zip", "Super Mario World"),
            rom("2", "homebrew.sfc", "Homebrew"),
        ];

        let covers = list_covers(&roms, &[library, local]);

        assert_eq!(covers.keys().collect::<Vec<_>>(), ["1"]);
    }

    #[test]
    fn fetches_nothing_for_a_game_with_a_cover_and_reuses_the_cached_index() {
        let dir = tempfile::tempdir().unwrap();
        let files = [("Named_Boxarts/Super Mario World (USA).png", "box")];
        let roms = [rom("1", "smw.zip", "Super Mario World")];
        run(
            &fake_github(&files, &["Super Mario World (USA)"]),
            &roms,
            dir.path(),
        );

        let second = fake_github(&files, &["Super Mario World (USA)"]);
        let result = run(&second, &roms, dir.path());

        assert_eq!(result.found, 1);
        assert!(second.requests().is_empty(), "{:?}", second.requests());
    }

    #[test]
    fn falls_back_to_exact_names_when_github_refuses_the_listing() {
        let dir = tempfile::tempdir().unwrap();
        let http = fake_github(&[("Named_Boxarts/Super Mario World (USA).png", "box")], &[]).route(
            &format!("{SNES_TREE}master"),
            403,
            "",
        );

        let result = run(
            &http,
            &[rom("1", "Super Mario World (USA).sfc", "Super Mario World")],
            dir.path(),
        );

        assert_eq!(result.found, 1);
    }

    #[test]
    fn media_root_defaults_to_the_data_folder() {
        let data = Path::new("/data");
        assert_eq!(media_root(None, data), Path::new("/data/library/media"));
        assert_eq!(
            media_root(Some("/mnt/deck/Emulation".into()), data),
            Path::new("/mnt/deck/Emulation/media")
        );
    }
}
