//! Apps other than emulators that the Apps tab lists: frontends, ports, GPU drivers and apps for PC
//! games. Each comes from `apps.json`, with what it needs from the library when it is a port.
//! The Recompa catalog adds every Android port beyond those.

pub mod recompa;

use std::collections::BTreeMap;
use std::path::Path;
use std::sync::OnceLock;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::api::ApiResult;
use crate::emulators::catalog::Platform;
use crate::emulators::install::{AppInstall, Archive};
use crate::emulators::launch::{basename, expand_home};
use crate::emulators::{self, DownloadProgress, Host};
use crate::{gamedb, library};

const APPS_JSON: &str = include_str!("../../../app/packages/device-profiles/emulators/apps.json");

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AppKind {
    Frontend,
    /// A native port or recompilation that builds the game from the user's own copy.
    Port,
    Driver,
    /// An app that plays PC games, which Pocketsync lists but doesn't link to the library.
    Pc,
}

/// Where the app comes from on a platform.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Get {
    /// The newest release on GitHub, from its first asset whose name matches.
    GithubRelease(GithubAsset),
    /// The app's Play Store page, by its package.
    PlayStore,
    /// A page where the user gets it themselves, such as a paid download.
    Link(String),
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct GithubAsset {
    pub repo: String,
    /// The asset's file name, where `*` stands for any run of characters such as a version.
    pub asset: String,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MacApp {
    /// Install locations in the order installs try them. `~` stands for the home folder.
    pub app_paths: Vec<String>,
    pub get: Get,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct AndroidApp {
    /// The package that shows the app is installed, when it is known.
    pub package: Option<String>,
    pub get: Get,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct LinkApp {
    pub get: Get,
}

/// The library games that unlock a port: any game of `systems`, any game RetroAchievements knows
/// as one of `ra_game_ids`, or a dump with one of `hashes`.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnlockedBy {
    /// What the port needs, as the card names it when the library lacks it.
    pub game: String,
    #[serde(default)]
    pub systems: Vec<String>,
    #[serde(default)]
    pub ra_game_ids: Vec<u64>,
    #[serde(default)]
    pub hashes: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDef {
    pub name: String,
    pub kind: AppKind,
    pub description: String,
    pub homepage: String,
    pub unlocked_by: Option<UnlockedBy>,
    pub macos: Option<MacApp>,
    pub linux: Option<LinkApp>,
    pub windows: Option<LinkApp>,
    pub android: Option<AndroidApp>,
}

#[derive(Deserialize)]
struct AppsFile {
    apps: BTreeMap<String, AppDef>,
}

fn catalog() -> &'static BTreeMap<String, AppDef> {
    static APPS: OnceLock<BTreeMap<String, AppDef>> = OnceLock::new();
    APPS.get_or_init(|| {
        serde_json::from_str::<AppsFile>(APPS_JSON)
            .expect("apps.json is valid")
            .apps
    })
}

/// How Pocketsync tells the app is on this device.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Detect<'a> {
    MacBundle(&'a [String]),
    Package(&'a str),
    Nothing,
}

/// The app's build for `platform`, or `None` when it has none there.
fn on_platform(def: &AppDef, platform: Platform) -> Option<(Detect<'_>, &Get)> {
    match platform {
        Platform::Macos => def
            .macos
            .as_ref()
            .map(|app| (Detect::MacBundle(&app.app_paths), &app.get)),
        Platform::Linux => def.linux.as_ref().map(|app| (Detect::Nothing, &app.get)),
        Platform::Android => def.android.as_ref().map(|app| {
            let detect = app
                .package
                .as_deref()
                .map_or(Detect::Nothing, Detect::Package);
            (detect, &app.get)
        }),
        Platform::Windows => def.windows.as_ref().map(|app| (Detect::Nothing, &app.get)),
    }
}

/// What the card's button does when the app is missing.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum AppSource {
    /// Pocketsync downloads and installs it.
    Download,
    PlayStore,
    Website,
}

/// A port's link to the library: what it needs, and the library games that provide it.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Unlock {
    pub game: String,
    pub library_games: Vec<String>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    pub id: String,
    pub name: String,
    pub kind: AppKind,
    pub description: String,
    pub installed: bool,
    pub source: AppSource,
    /// The page the card opens: the store page or website, or the project's homepage for a download.
    pub url: String,
    pub unlock: Option<Unlock>,
}

/// A library game, as far as unlocking ports goes.
pub struct LibraryGame {
    pub name: String,
    pub system: String,
    /// The RetroAchievements hash, when the import computed one.
    pub ra_hash: Option<String>,
}

fn unlocks(rule: &UnlockedBy, game: &LibraryGame) -> bool {
    if rule.systems.contains(&game.system) {
        return true;
    }
    let Some(hash) = game.ra_hash.as_deref().map(str::to_ascii_lowercase) else {
        return false;
    };
    if rule
        .hashes
        .iter()
        .any(|accepted| accepted.eq_ignore_ascii_case(&hash))
    {
        return true;
    }
    gamedb::lookup(&hash).is_some_and(|known| rule.ra_game_ids.contains(&known.id))
}

fn play_store_url(package: &str) -> String {
    format!("https://play.google.com/store/apps/details?id={package}")
}

/// The apps that run on `platform`, with which are installed and which library games unlock each
/// port.
pub fn overview(
    platform: Platform,
    installed: impl Fn(Detect) -> bool,
    games: &[LibraryGame],
) -> Vec<AppStatus> {
    let mut apps = Vec::new();
    for (id, def) in catalog() {
        let Some((detect, get)) = on_platform(def, platform) else {
            continue;
        };
        let (source, url) = match (get, detect) {
            (Get::GithubRelease(_), _) => (AppSource::Download, def.homepage.clone()),
            (Get::PlayStore, Detect::Package(package)) => {
                (AppSource::PlayStore, play_store_url(package))
            }
            (Get::PlayStore, _) => (AppSource::Website, def.homepage.clone()),
            (Get::Link(url), _) => (AppSource::Website, url.clone()),
        };
        let unlock = def.unlocked_by.as_ref().map(|rule| Unlock {
            game: rule.game.clone(),
            library_games: games
                .iter()
                .filter(|game| unlocks(rule, game))
                .map(|game| game.name.clone())
                .collect(),
        });
        apps.push(AppStatus {
            id: id.clone(),
            name: def.name.clone(),
            kind: def.kind,
            description: def.description.clone(),
            installed: installed(detect),
            source,
            url,
            unlock,
        });
    }
    apps
}

fn installed_here(detect: Detect, home_dir: &str) -> bool {
    match detect {
        Detect::MacBundle(paths) => paths
            .iter()
            .any(|path| Path::new(&expand_home(path, home_dir)).exists()),
        Detect::Package(package) => package_installed(package),
        Detect::Nothing => false,
    }
}

#[cfg(target_os = "android")]
fn package_installed(package: &str) -> bool {
    emulators::android::plugin::installed_version(package).is_some()
}

#[cfg(not(target_os = "android"))]
fn package_installed(_package: &str) -> bool {
    false
}

/// The apps for this device, with the library's games that unlock its ports.
pub fn library_overview(conn: &Connection, home_dir: &str) -> rusqlite::Result<Vec<AppStatus>> {
    let games: Vec<LibraryGame> = library::list_roms(conn)?
        .into_iter()
        .map(|rom| LibraryGame {
            name: rom.display_name,
            system: rom.system,
            ra_hash: rom.ramd5,
        })
        .collect();
    Ok(overview(
        Platform::current(),
        |detect| installed_here(detect, home_dir),
        &games,
    ))
}

/// Whether a file name matches a pattern where `*` stands for any run of characters.
fn matches_pattern(pattern: &str, name: &str) -> bool {
    let mut parts = pattern.split('*');
    let first = parts.next().unwrap_or_default();
    let Some(mut rest) = name.strip_prefix(first) else {
        return false;
    };
    let tail: Vec<&str> = parts.collect();
    let Some((last, middle)) = tail.split_last() else {
        return rest.is_empty();
    };
    for part in middle {
        match rest.find(part) {
            Some(at) => rest = &rest[at + part.len()..],
            None => return false,
        }
    }
    rest.len() >= last.len() && rest.ends_with(last)
}

#[derive(Debug, Deserialize)]
struct ReleaseAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Debug, Deserialize)]
struct Release {
    assets: Vec<ReleaseAsset>,
}

/// The download URL of the asset matching `pattern`. When several match, the shortest name wins,
/// so `gamenative-v1.4.2.apk` beats `gamenative-v1.4.2-legacy-xr.apk`.
fn pick_asset(assets: &[ReleaseAsset], pattern: &str) -> Option<String> {
    assets
        .iter()
        .filter(|asset| matches_pattern(pattern, &asset.name))
        .min_by_key(|asset| asset.name.len())
        .map(|asset| asset.browser_download_url.clone())
}

fn latest_asset_url(asset: &GithubAsset) -> Result<String, String> {
    let release: Release = crate::http::blocking_client()
        .get(format!(
            "https://api.github.com/repos/{}/releases/latest",
            asset.repo
        ))
        .header("Accept", "application/vnd.github+json")
        .send()
        .and_then(|response| response.error_for_status())
        .and_then(|response| response.text())
        .map_err(|err| err.to_string())
        .and_then(|body| serde_json::from_str(&body).map_err(|err| err.to_string()))?;
    pick_asset(&release.assets, &asset.asset).ok_or_else(|| {
        format!(
            "{}'s latest release has no file matching {}",
            asset.repo, asset.asset
        )
    })
}

/// Downloads the app's newest release from GitHub and installs it. Does nothing when it is installed.
pub fn install(
    id: &str,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    let Some(def) = catalog().get(id) else {
        return ApiResult::fail("unknown-app", format!("Pocketsync doesn't know {id}."));
    };
    let name = &def.name;
    let platform = Platform::current();
    let Some((detect, Get::GithubRelease(asset))) = on_platform(def, platform) else {
        return ApiResult::fail(
            "no-download",
            format!("Pocketsync can't install {name} here. Open its page instead."),
        );
    };
    if installed_here(detect, &host.home_dir) {
        return ApiResult::ok(());
    }
    let url = match latest_asset_url(asset) {
        Ok(url) => url,
        Err(error) => {
            return ApiResult::fail(
                error,
                format!(
                    "Couldn't find {name}'s latest release. Check your connection and try again."
                ),
            )
        }
    };
    match (platform, detect) {
        (Platform::Android, Detect::Package(package)) => {
            install_apk(name, package, &url, None, host, on_progress)
        }
        (Platform::Macos, Detect::MacBundle(app_paths)) => {
            install_mac_app(name, app_paths, url, host, on_progress)
        }
        _ => ApiResult::fail(
            "unsupported-platform",
            format!("Pocketsync can't install {name} here yet."),
        ),
    }
}

fn install_mac_app(
    name: &str,
    app_paths: &[String],
    url: String,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    let Some(archive) = Archive::from_file_name(&url) else {
        return ApiResult::fail(
            "unknown-archive",
            format!("Pocketsync can't open {name}'s download."),
        );
    };
    let destinations: Vec<String> = app_paths
        .iter()
        .map(|path| expand_home(path, &host.home_dir))
        .collect();
    let plan = AppInstall {
        url,
        archive,
        bundle_name: basename(&destinations[0]).to_string(),
        destinations,
    };
    match emulators::macos::install_app(&plan, on_progress) {
        Ok(_) => ApiResult::ok(()),
        Err(error) => ApiResult::fail(
            error,
            format!("Couldn't install {name}. Check your connection and try again."),
        ),
    }
}

#[cfg_attr(not(target_os = "android"), allow(dead_code))]
fn sha256_matches(bytes: &[u8], expected: &str) -> bool {
    use sha2::{Digest, Sha256};
    let actual: String = Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    actual.eq_ignore_ascii_case(expected)
}

/// Every port in the Recompa catalog that the curated apps don't already list. They install on
/// Android; a computer lists them so the user can browse them and see what the library unlocks.
pub fn ports_overview(
    conn: &Connection,
    cache_dir: &Path,
) -> Result<Vec<recompa::PortStatus>, String> {
    let ports = recompa::load(cache_dir)?;
    let roms = library::list_roms(conn).map_err(|err| err.to_string())?;
    let library = recompa::library_hashes(&roms, cache_dir);
    let packages: Vec<&str> = ports.iter().map(|port| port.package.as_str()).collect();
    let curated: std::collections::BTreeSet<&str> = catalog()
        .values()
        .filter_map(|def| def.android.as_ref()?.package.as_deref())
        .collect();
    Ok(recompa::overview(
        &ports,
        &installed_packages(&packages),
        &library,
        &curated,
        (Platform::current() == Platform::Android).then(emulators::android::device_sdk),
    ))
}

#[cfg(target_os = "android")]
fn installed_packages(packages: &[&str]) -> std::collections::BTreeSet<String> {
    emulators::android::plugin::installed_packages(packages)
}

#[cfg(not(target_os = "android"))]
fn installed_packages(_packages: &[&str]) -> std::collections::BTreeSet<String> {
    Default::default()
}

/// Installs a Recompa port from its author's release, after checking the APK's SHA-256.
pub fn install_port(
    id: &str,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    if Platform::current() != Platform::Android {
        return ApiResult::fail(
            "unsupported-platform",
            "Ports from Recompa install on Android only.",
        );
    }
    let ports = match recompa::load(Path::new(&host.cache_dir)) {
        Ok(ports) => ports,
        Err(error) => {
            return ApiResult::fail(
                error,
                "Couldn't load the port catalog. Check your connection and try again.",
            )
        }
    };
    let Some(port) = ports.iter().find(|port| port.id == id) else {
        return ApiResult::fail("unknown-port", "This port is no longer in the catalog.");
    };
    install_apk(
        &port.name,
        &port.package,
        &port.apk.url,
        port.apk.sha256.as_deref(),
        host,
        on_progress,
    )
}

#[cfg(not(target_os = "android"))]
fn install_apk(
    _name: &str,
    _package: &str,
    _url: &str,
    _sha256: Option<&str>,
    _host: &Host,
    _on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    unreachable!("only Android installs Android apps")
}

/// Hands the APK to Android's installer, which asks the user to confirm. A download whose SHA-256
/// differs from `sha256` is refused before it reaches the installer.
#[cfg(target_os = "android")]
fn install_apk(
    name: &str,
    package: &str,
    url: &str,
    sha256: Option<&str>,
    host: &Host,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> ApiResult<()> {
    use emulators::android::plugin;
    let apk = Path::new(&host.cache_dir).join(format!("{package}.apk"));
    let saved = emulators::download_with_progress(url, on_progress)
        .and_then(|bytes| match sha256 {
            Some(expected) if !sha256_matches(&bytes, expected) => {
                Err(format!("{url} doesn't match its published SHA-256"))
            }
            _ => Ok(bytes),
        })
        .and_then(|bytes| std::fs::write(&apk, bytes).map_err(|err| err.to_string()));
    if let Err(error) = saved {
        return ApiResult::fail(
            error,
            format!("Couldn't download {name}. Check your connection and try again."),
        );
    }
    let installed = plugin::install_apk(&apk.to_string_lossy());
    let _ = std::fs::remove_file(&apk);
    if let Err(error) = installed {
        return ApiResult::fail(error.clone(), error);
    }
    if plugin::installed_version(package).is_some() {
        ApiResult::ok(())
    } else {
        ApiResult::fail(
            "install-cancelled",
            format!("{name} wasn't installed. Try again and tap Install."),
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const OCARINA_USA_1_0: &str = "5bd1fe107bf8106b2ab6650abecd54d6";
    const MAJORAS_MASK_USA: &str = "2a0a8acb61538235bc1094d297fb6556";
    const MAJORAS_MASK_OTHER: &str = "05ad897a87d88ea7be737246be07d3e7";

    fn game(name: &str, system: &str, ra_hash: Option<&str>) -> LibraryGame {
        LibraryGame {
            name: name.into(),
            system: system.into(),
            ra_hash: ra_hash.map(str::to_owned),
        }
    }

    fn find<'a>(apps: &'a [AppStatus], id: &str) -> Option<&'a AppStatus> {
        apps.iter().find(|app| app.id == id)
    }

    #[test]
    fn a_library_rom_unlocks_the_port_that_needs_it() {
        let games = [
            game("Ocarina of Time", "n64", Some(OCARINA_USA_1_0)),
            game("Majora's Mask (Europe)", "n64", Some(MAJORAS_MASK_OTHER)),
        ];
        let apps = overview(Platform::Macos, |_| false, &games);
        let ship = find(&apps, "ship-of-harkinian").unwrap();
        assert_eq!(
            ship.unlock.as_ref().unwrap().library_games,
            vec!["Ocarina of Time"]
        );
        assert_eq!(ship.source, AppSource::Download);
        let recomp = find(&apps, "zelda64recomp").unwrap();
        assert!(recomp.unlock.as_ref().unwrap().library_games.is_empty());

        let usa = [game(
            "Majora's Mask",
            "n64",
            Some(&MAJORAS_MASK_USA.to_uppercase()),
        )];
        let apps = overview(Platform::Macos, |_| false, &usa);
        let recomp = find(&apps, "zelda64recomp").unwrap();
        assert_eq!(
            recomp.unlock.as_ref().unwrap().library_games,
            vec!["Majora's Mask"]
        );
    }

    #[test]
    fn lists_only_the_apps_each_platform_runs() {
        let switch = [game("Some Switch game", "switch", None)];
        let android = overview(Platform::Android, |_| false, &switch);
        assert!(find(&android, "ship-of-harkinian").is_none());
        let peanuts = find(&android, "peanuts-native").unwrap();
        assert_eq!(
            peanuts.unlock.as_ref().unwrap().library_games,
            vec!["Some Switch game"]
        );
        let daijisho = find(&android, "daijisho").unwrap();
        assert_eq!(daijisho.source, AppSource::PlayStore);
        assert_eq!(
            daijisho.url,
            "https://play.google.com/store/apps/details?id=com.magneticchen.daijishou"
        );
        assert_eq!(find(&android, "turnip").unwrap().source, AppSource::Website);
        assert!(find(&android, "cocoon").unwrap().unlock.is_none());

        let deck = overview(Platform::Linux, |_| false, &[]);
        assert_eq!(
            find(&deck, "zelda64recomp").map(|app| app.source),
            Some(AppSource::Website)
        );
        assert!(find(&deck, "cocoon").is_none());
        let windows = overview(Platform::Windows, |_| false, &[]);
        assert_eq!(
            find(&windows, "ship-of-harkinian").map(|app| app.source),
            Some(AppSource::Website)
        );
        assert!(find(&windows, "cocoon").is_none());
    }

    #[test]
    fn reports_what_the_device_has_installed() {
        let apps = overview(
            Platform::Android,
            |detect| detect == Detect::Package("rip.moth.cocoonshell"),
            &[],
        );
        assert!(find(&apps, "cocoon").unwrap().installed);
        assert!(!find(&apps, "winlator").unwrap().installed);
    }

    #[test]
    fn every_entry_can_be_installed_or_opened_where_it_is_listed() {
        for (id, def) in catalog() {
            if let Some(app) = &def.android {
                match &app.get {
                    Get::GithubRelease(asset) => {
                        assert!(app.package.is_some(), "{id} needs a package to detect it");
                        assert!(asset.asset.ends_with(".apk"), "{id}");
                    }
                    Get::PlayStore => assert!(app.package.is_some(), "{id}"),
                    Get::Link(url) => assert!(url.starts_with("https://"), "{id}"),
                }
            }
            if let Some(MacApp {
                app_paths,
                get: Get::GithubRelease(asset),
            }) = &def.macos
            {
                assert!(app_paths[0].ends_with(".app"), "{id}");
                assert!(Archive::from_file_name(&asset.asset).is_some(), "{id}");
            }
            for app in [&def.linux, &def.windows].into_iter().flatten() {
                assert!(
                    matches!(app.get, Get::Link(_)),
                    "{id}: Linux and Windows installs aren't built"
                );
            }
        }
    }

    #[test]
    fn picks_the_release_file_that_matches_the_pattern() {
        let asset = |name: &str| ReleaseAsset {
            name: name.into(),
            browser_download_url: format!("https://example.com/{name}"),
        };
        let gamenative = [
            asset("gamenative-v1.4.2-legacy-xr.apk"),
            asset("gamenative-v1.4.2.apk"),
        ];
        assert_eq!(
            pick_asset(&gamenative, "gamenative-v*.apk").as_deref(),
            Some("https://example.com/gamenative-v1.4.2.apk")
        );
        let ship = [
            asset("SoH-Dewey-Charlie-Win64.zip"),
            asset("SoH-Dewey-Charlie.appimage"),
            asset("SoH-Dewey-Charlie-Mac.zip"),
        ];
        assert_eq!(
            pick_asset(&ship, "SoH-*-Mac.zip").as_deref(),
            Some("https://example.com/SoH-Dewey-Charlie-Mac.zip")
        );
        assert_eq!(pick_asset(&ship, "SoH-*.dmg"), None);
        assert!(matches_pattern("cocoon-*.apk", "cocoon-beta-3-13.apk"));
        assert!(!matches_pattern("a*a", "a"));
        assert!(matches_pattern("exact.apk", "exact.apk"));
    }
}
