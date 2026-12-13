//! Steam library art from SteamGridDB, saved as `media/<es-de system>/steam/<kind>/<rom base>.<png|jpg>`.

use std::fmt;
use std::path::{Path, PathBuf};

use serde::de::DeserializeOwned;
use serde::Deserialize;

use crate::http::Http;
use crate::libretro::encode_uri_component;
use crate::media::{write_atomically, MediaRom};

const API: &str = "https://www.steamgriddb.com/api/v2";

/// The art Steam shows for a library entry. A Steam shortcut's files in
/// `userdata/<id>/config/grid/` are `<appid>p` (grid), `<appid>` (capsule), `<appid>_hero`,
/// `<appid>_logo` and `<appid>_icon`. Each kind maps to its SteamGridDB endpoint and filters.
pub const STEAM_ART: [(&str, &str, &str); 5] = [
    (
        "grid",
        "grids",
        "dimensions=600x900,660x930&mimes=image/png,image/jpeg",
    ),
    (
        "capsule",
        "grids",
        "dimensions=920x430,460x215&mimes=image/png,image/jpeg",
    ),
    ("hero", "heroes", "mimes=image/png,image/jpeg"),
    ("logo", "logos", "mimes=image/png"),
    ("icon", "icons", "mimes=image/png"),
];

const EXTENSIONS: [&str; 2] = ["png", "jpg"];

#[derive(Debug)]
pub enum SteamGridDbError {
    /// A bad key stops the whole run instead of failing every game.
    Auth,
    Other(String),
}

impl fmt::Display for SteamGridDbError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Self::Auth => f.write_str("SteamGridDB rejected the API key."),
            Self::Other(err) => f.write_str(err),
        }
    }
}

fn steam_art_dir(media_root: &Path, rom: &MediaRom, kind: &str) -> PathBuf {
    media_root
        .join(crate::systems::esde_folder(&rom.system))
        .join("steam")
        .join(kind)
}

/// The Steam art on disk for a ROM, by kind, with the same base-name rule as covers.
pub fn steam_grid_art_paths(media_root: &Path, rom: &MediaRom) -> Vec<(&'static str, PathBuf)> {
    let base = rom.base_name();
    STEAM_ART
        .iter()
        .filter_map(|(kind, _, _)| {
            EXTENSIONS
                .iter()
                .map(|ext| steam_art_dir(media_root, rom, kind).join(format!("{base}.{ext}")))
                .find(|file| crate::storage::exists(file))
                .map(|file| (*kind, file))
        })
        .collect()
}

/// Copies the ROM's portrait Steam grid art to its cover when it has no cover. True when the ROM
/// ends up with a cover. The bytes are kept as they are, so a JPEG grid stays a JPEG under the
/// cover's `.png` name, which ES-DE and the webview both read by content.
pub fn cover_from_grid(media_root: &Path, rom: &MediaRom) -> bool {
    let cover = crate::media::media_file_path(media_root, rom, crate::libretro::MediaKind::Covers);
    if crate::storage::exists(&cover) {
        return true;
    }
    let Some((_, grid)) = steam_grid_art_paths(media_root, rom)
        .into_iter()
        .find(|(kind, _)| *kind == "grid")
    else {
        return false;
    };
    match crate::storage::read(&grid).and_then(|bytes| write_atomically(&cover, &bytes)) {
        Ok(()) => true,
        Err(err) => {
            log::warn!(
                "Could not save the Steam grid as the cover of {}: {err}",
                rom.filename
            );
            false
        }
    }
}

/// The title SteamGridDB knows a game by: the display name without region or dump tags.
pub fn search_term(display_name: &str) -> String {
    let mut out = String::new();
    let mut closing = None;
    for c in display_name.chars() {
        match (closing, c) {
            (None, '(') => closing = Some(')'),
            (None, '[') => closing = Some(']'),
            (Some(end), c) if c == end => {
                closing = None;
                out.push(' ');
            }
            (Some(_), _) => {}
            (None, c) => out.push(c),
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[derive(Deserialize)]
struct SgdbResponse<T> {
    success: bool,
    data: Option<T>,
}

#[derive(Deserialize)]
struct Game {
    id: u64,
}

#[derive(Deserialize)]
struct Image {
    url: String,
}

async fn api_get<T: DeserializeOwned>(
    http: &impl Http,
    key: &str,
    url: &str,
) -> Result<Option<T>, SteamGridDbError> {
    let response = http
        .get(url, Some(key))
        .await
        .map_err(SteamGridDbError::Other)?;
    if response.status == 401 {
        return Err(SteamGridDbError::Auth);
    }
    if !response.ok() {
        return Ok(None);
    }
    let body: SgdbResponse<T> = serde_json::from_slice(&response.body)
        .map_err(|err| SteamGridDbError::Other(err.to_string()))?;
    Ok(body.data.filter(|_| body.success))
}

/// Downloads each Steam art kind the ROM is missing. Returns how many kinds it has afterwards.
pub async fn download_steam_art(
    http: &impl Http,
    key: &str,
    rom: &MediaRom,
    media_root: &Path,
) -> Result<usize, SteamGridDbError> {
    let existing = steam_grid_art_paths(media_root, rom);
    let missing: Vec<_> = STEAM_ART
        .iter()
        .filter(|(kind, _, _)| !existing.iter().any(|(have, _)| have == kind))
        .collect();
    let mut have = STEAM_ART.len() - missing.len();
    if missing.is_empty() {
        return Ok(have);
    }

    let term = encode_uri_component(&search_term(&rom.display_name));
    let games: Option<Vec<Game>> =
        api_get(http, key, &format!("{API}/search/autocomplete/{term}")).await?;
    let Some(game_id) = games.and_then(|games| games.first().map(|game| game.id)) else {
        return Ok(have);
    };

    let base = rom.base_name();
    for (kind, endpoint, query) in missing {
        let url = format!("{API}/{endpoint}/game/{game_id}?{query}&nsfw=false&humor=false");
        let images: Option<Vec<Image>> = api_get(http, key, &url).await?;
        let Some(image_url) = images.and_then(|images| images.into_iter().next().map(|i| i.url))
        else {
            continue;
        };
        let response = http
            .get(&image_url, None)
            .await
            .map_err(SteamGridDbError::Other)?;
        if !response.ok() {
            continue;
        }
        let is_png = url::Url::parse(&image_url)
            .map(|u| u.path().to_lowercase().ends_with(".png"))
            .unwrap_or(false);
        let ext = if is_png { "png" } else { "jpg" };
        let file = steam_art_dir(media_root, rom, kind).join(format!("{base}.{ext}"));
        write_atomically(&file, &response.body)
            .map_err(|err| SteamGridDbError::Other(err.to_string()))?;
        have += 1;
    }
    Ok(have)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::media::tests::{rom, FakeHttp};
    use crate::media::{download_library_media, MediaDirs, MediaDownloadStatus};

    const CDN: &str = "https://cdn2.steamgriddb.com";

    fn ok(data: serde_json::Value) -> String {
        serde_json::json!({ "success": true, "data": data }).to_string()
    }

    /// SteamGridDB with one game (id 7, "Super Metroid") that has a grid, a hero and a logo.
    fn fake_steam_grid_db() -> FakeHttp {
        let game = |endpoint: &str, query: &str| {
            format!("{API}/{endpoint}/game/7?{query}&nsfw=false&humor=false")
        };
        let mut http = FakeHttp {
            bearer: Some("good-key".into()),
            ..Default::default()
        }
        .route(
            &format!("{API}/search/autocomplete/Super%20Metroid"),
            200,
            ok(serde_json::json!([{ "id": 7 }, { "id": 8 }])),
        )
        .route(&format!("{CDN}/grid/a.png"), 200, "a.png")
        .route(&format!("{CDN}/hero/b.jpg"), 200, "b.jpg")
        .route(&format!("{CDN}/logo/c.png"), 200, "c.png");
        for (_, endpoint, query) in STEAM_ART {
            http = http.route(&game(endpoint, query), 200, ok(serde_json::json!([])));
        }
        http.route(
            &game("grids", STEAM_ART[0].2),
            200,
            ok(serde_json::json!([{ "url": format!("{CDN}/grid/a.png") }])),
        )
        .route(
            &game("heroes", STEAM_ART[2].2),
            200,
            ok(serde_json::json!([{ "url": format!("{CDN}/hero/b.jpg") }])),
        )
        .route(
            &game("logos", STEAM_ART[3].2),
            200,
            ok(serde_json::json!([{ "url": format!("{CDN}/logo/c.png") }])),
        )
    }

    fn metroid(id: &str, filename: &str) -> MediaRom {
        rom(id, filename, "Super Metroid (USA) [!]")
    }

    fn run(http: &FakeHttp, roms: &[MediaRom], root: &Path, key: &str) -> MediaDownloadStatus {
        let dirs = MediaDirs {
            media_root: root.to_path_buf(),
            cache_dir: root.join("cache"),
            local_media_root: root.join("local"),
            installed: Default::default(),
            old_media_roots: vec![],
        };
        tauri::async_runtime::block_on(download_library_media(http, roms, &dirs, Some(key), |_| {}))
    }

    #[test]
    fn saves_each_kind_the_game_has_under_the_steam_folder() {
        let root = tempfile::tempdir().unwrap();
        let status = run(
            &fake_steam_grid_db(),
            &[metroid("1", "sm.sfc")],
            root.path(),
            "good-key",
        );

        assert_eq!(status.steam.unwrap().found, 1);
        let art = steam_grid_art_paths(root.path(), &metroid("1", "sm.sfc"));
        let steam = root.path().join("snes/steam");
        assert_eq!(
            art,
            [
                ("grid", steam.join("grid/sm.png")),
                ("hero", steam.join("hero/sm.jpg")),
                ("logo", steam.join("logo/sm.png")),
            ]
        );
        assert_eq!(std::fs::read_to_string(&art[1].1).unwrap(), "b.jpg");
    }

    #[test]
    fn asks_only_for_the_kinds_still_missing_on_a_second_run() {
        let root = tempfile::tempdir().unwrap();
        run(
            &fake_steam_grid_db(),
            &[metroid("1", "sm.sfc")],
            root.path(),
            "good-key",
        );
        let second = fake_steam_grid_db();
        run(&second, &[metroid("1", "sm.sfc")], root.path(), "good-key");

        let endpoints: Vec<_> = second
            .requests()
            .iter()
            .filter(|url| url.contains("/game/7"))
            .map(|url| {
                url.split("/game/")
                    .next()
                    .unwrap()
                    .rsplit('/')
                    .next()
                    .unwrap()
                    .to_string()
            })
            .collect();
        assert_eq!(endpoints, ["grids", "icons"]);
    }

    #[test]
    fn stops_after_steamgriddb_rejects_the_key_and_reports_it() {
        let root = tempfile::tempdir().unwrap();
        let http = fake_steam_grid_db();
        let roms: Vec<_> = (0..10)
            .map(|i| metroid(&i.to_string(), &format!("{i}.sfc")))
            .collect();

        let status = run(&http, &roms, root.path(), "bad-key");

        let steam = status.steam.unwrap();
        assert_eq!(steam.found, 0);
        assert!(steam.error.unwrap().contains("API key"));
        let requests = http.requests();
        assert!(!requests.iter().any(|url| url.contains("/game/")));
        assert!(
            requests
                .iter()
                .filter(|url| url.contains("/search/"))
                .count()
                < roms.len()
        );
    }

    #[test]
    fn a_game_libretro_lacks_takes_its_steam_grid_as_its_cover() {
        let root = tempfile::tempdir().unwrap();
        let game = MediaRom {
            system: "switch".into(),
            ..metroid("1", "Super Metroid [0100000000000000][v0].nsp")
        };

        let status = run(
            &fake_steam_grid_db(),
            std::slice::from_ref(&game),
            root.path(),
            "good-key",
        );

        assert_eq!((status.found, status.missing.len()), (1, 0));
        let cover =
            crate::media::media_file_path(root.path(), &game, crate::libretro::MediaKind::Covers);
        assert_eq!(std::fs::read_to_string(cover).unwrap(), "a.png");
    }

    #[test]
    fn searches_by_title_without_region_or_dump_tags() {
        assert_eq!(search_term("Super Metroid (USA) [!]"), "Super Metroid");
    }
}
