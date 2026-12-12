//! The Recompa catalog of Android ports (https://recompa.app), the list DroidDeck's Recomps tab
//! reads too. Pocketsync caches it for a day, installs a port from its author's GitHub release after
//! checking the release's SHA-256, and matches the game files a port needs against the library.

use std::collections::{BTreeSet, HashMap};
use std::io::Read;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};

use crate::library::Rom;

const INDEX_URL: &str = "https://recompa.app/index.json";
const REFRESH_AFTER: Duration = Duration::from_secs(24 * 60 * 60);
const FETCH_TIMEOUT: Duration = Duration::from_secs(60);
const INDEX_FILE: &str = "recompa-index.json";
const HASHES_FILE: &str = "rom-sha1.json";
/// The library systems whose dumps ports ask for by SHA-1. Disc systems are left out because the
/// library keeps them as CHD, which never matches a raw dump's hash.
const HASHED_SYSTEMS: [&str; 9] = [
    "n64", "snes", "nes", "gba", "gb", "gbc", "nds", "genesis", "sms",
];
const MAX_HASHED_BYTES: u64 = 256 * 1024 * 1024;

#[derive(Debug, Deserialize)]
struct RawIndex {
    ports: Vec<RawPort>,
    #[serde(default)]
    platforms: Vec<RawPlatform>,
}

#[derive(Debug, Deserialize)]
struct RawPlatform {
    id: String,
    name: String,
}

#[derive(Debug, Deserialize)]
struct RawPort {
    id: String,
    name: String,
    original_platform: Option<String>,
    #[serde(rename = "type")]
    kind: Option<String>,
    description: Option<String>,
    art: Option<RawArt>,
    #[serde(default)]
    forks: Vec<RawFork>,
    #[serde(default)]
    assets: Vec<RawAsset>,
    requirements: Option<RawRequirements>,
}

#[derive(Debug, Deserialize)]
struct RawArt {
    cover: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RawRequirements {
    min_sdk: Option<u32>,
}

#[derive(Debug, Deserialize)]
struct RawFork {
    repo: String,
    package: Option<String>,
    #[serde(default)]
    downloads: u64,
    #[serde(default)]
    official: bool,
    #[serde(default)]
    verified: bool,
    release: Option<RawRelease>,
}

#[derive(Debug, Deserialize)]
struct RawRelease {
    asset: Option<ReleaseFile>,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct ReleaseFile {
    pub url: String,
    pub sha256: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RawAsset {
    label: Option<String>,
    #[serde(default)]
    optional: bool,
    #[serde(default)]
    accepted: Vec<RawAccepted>,
}

#[derive(Debug, Deserialize)]
struct RawAccepted {
    sha1: String,
}

/// A game file the port needs, and the dumps it accepts.
#[derive(Debug, Clone, PartialEq)]
pub struct Needed {
    pub label: String,
    pub sha1s: Vec<String>,
}

/// A port Pocketsync can install: its chosen fork's package and release APK.
#[derive(Debug, Clone, PartialEq)]
pub struct Port {
    pub id: String,
    pub name: String,
    pub platform: String,
    pub kind: Option<String>,
    pub description: String,
    pub cover: Option<String>,
    pub repo: String,
    pub package: String,
    pub apk: ReleaseFile,
    pub needs: Vec<Needed>,
    pub min_sdk: u32,
}

/// The fork to install: the official one, else a verified one, else the most downloaded. Only a
/// fork with a package and a release APK counts.
fn pick_fork(forks: &[RawFork]) -> Option<&RawFork> {
    forks
        .iter()
        .filter(|fork| {
            fork.package.is_some()
                && fork
                    .release
                    .as_ref()
                    .is_some_and(|release| release.asset.is_some())
        })
        .max_by_key(|fork| (fork.official, fork.verified, fork.downloads))
}

/// The installable ports in the catalog, in its order.
pub fn parse(json: &str) -> Result<Vec<Port>, String> {
    let index: RawIndex = serde_json::from_str(json).map_err(|err| err.to_string())?;
    let platform_names: HashMap<&str, &str> = index
        .platforms
        .iter()
        .map(|platform| (platform.id.as_str(), platform.name.as_str()))
        .collect();
    let mut ports = Vec::new();
    for raw in &index.ports {
        let Some(fork) = pick_fork(&raw.forks) else {
            continue;
        };
        let (Some(package), Some(apk)) = (
            fork.package.clone(),
            fork.release
                .as_ref()
                .and_then(|release| release.asset.clone()),
        ) else {
            continue;
        };
        let platform = match raw.original_platform.as_deref() {
            None | Some("other") => "Other",
            Some(id) => platform_names.get(id).copied().unwrap_or(id),
        };
        ports.push(Port {
            id: raw.id.clone(),
            name: raw.name.clone(),
            platform: platform.to_string(),
            kind: raw.kind.clone(),
            description: raw.description.clone().unwrap_or_default(),
            cover: raw.art.as_ref().and_then(|art| art.cover.clone()),
            repo: fork.repo.clone(),
            package,
            apk,
            needs: raw
                .assets
                .iter()
                .filter(|asset| !asset.optional && !asset.accepted.is_empty())
                .map(|asset| Needed {
                    label: asset.label.clone().unwrap_or_else(|| "Game files".into()),
                    sha1s: asset
                        .accepted
                        .iter()
                        .map(|accepted| accepted.sha1.to_ascii_lowercase())
                        .collect(),
                })
                .collect(),
            min_sdk: raw
                .requirements
                .as_ref()
                .and_then(|requirements| requirements.min_sdk)
                .unwrap_or(0),
        });
    }
    Ok(ports)
}

fn is_fresh(path: &Path) -> bool {
    std::fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|modified| SystemTime::now().duration_since(modified).ok())
        .is_some_and(|age| age < REFRESH_AFTER)
}

fn fetch_index() -> Result<String, String> {
    reqwest::blocking::Client::builder()
        .user_agent(concat!("Pocketsync/", env!("CARGO_PKG_VERSION")))
        .timeout(FETCH_TIMEOUT)
        .build()
        .map_err(|err| err.to_string())?
        .get(INDEX_URL)
        .send()
        .and_then(|response| response.error_for_status())
        .and_then(|response| response.text())
        .map_err(|err| err.to_string())
}

/// The catalog, from the day-old cache when it is fresh, else from recompa.app, else from a stale
/// cache when the fetch fails.
pub fn load(cache_dir: &Path) -> Result<Arc<Vec<Port>>, String> {
    static PARSED: Mutex<Option<(SystemTime, Arc<Vec<Port>>)>> = Mutex::new(None);
    let path = cache_dir.join(INDEX_FILE);
    if !is_fresh(&path) {
        match fetch_index() {
            Ok(body) => {
                parse(&body)?;
                let _ = std::fs::create_dir_all(cache_dir);
                std::fs::write(&path, body).map_err(|err| err.to_string())?;
            }
            Err(error) if !path.exists() => return Err(error),
            Err(error) => log::warn!("Using the cached Recompa catalog: {error}"),
        }
    }
    let modified = std::fs::metadata(&path)
        .and_then(|meta| meta.modified())
        .map_err(|err| err.to_string())?;
    let mut parsed = PARSED.lock().map_err(|err| err.to_string())?;
    if let Some((at, ports)) = parsed.as_ref() {
        if *at == modified {
            return Ok(ports.clone());
        }
    }
    let json = std::fs::read_to_string(&path).map_err(|err| err.to_string())?;
    let ports = Arc::new(parse(&json)?);
    *parsed = Some((modified, ports.clone()));
    Ok(ports)
}

/// Puts an N64 ROM in big-endian (`.z64`) order, the order ports list hashes for.
fn to_z64(bytes: &mut [u8]) {
    match bytes.get(..4) {
        Some([0x37, 0x80, 0x40, 0x12]) => {
            for pair in bytes.chunks_exact_mut(2) {
                pair.swap(0, 1);
            }
        }
        Some([0x40, 0x12, 0x37, 0x80]) => {
            for word in bytes.chunks_exact_mut(4) {
                word.reverse();
            }
        }
        _ => {}
    }
}

fn file_sha1(path: &Path, system: &str) -> Option<String> {
    let mut bytes = Vec::new();
    std::fs::File::open(path)
        .ok()?
        .read_to_end(&mut bytes)
        .ok()?;
    if system == "n64" {
        to_z64(&mut bytes);
    }
    Some(
        Sha1::digest(&bytes)
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect(),
    )
}

/// The SHA-1 of each library dump on the hashed systems, keyed to the games' names. Hashes are
/// cached by path, size and modification time, so a dump is read once.
pub fn library_hashes(roms: &[Rom], cache_dir: &Path) -> HashMap<String, Vec<String>> {
    let cache_path = cache_dir.join(HASHES_FILE);
    let cached: HashMap<String, String> = std::fs::read_to_string(&cache_path)
        .ok()
        .and_then(|json| serde_json::from_str(&json).ok())
        .unwrap_or_default();
    let mut kept = HashMap::new();
    let mut names_by_hash: HashMap<String, Vec<String>> = HashMap::new();
    for rom in roms {
        if !HASHED_SYSTEMS.contains(&rom.system.as_str()) || rom.size as u64 > MAX_HASHED_BYTES {
            continue;
        }
        let path = Path::new(&rom.file_path);
        let Some(modified) = std::fs::metadata(path)
            .and_then(|meta| meta.modified())
            .ok()
            .and_then(|time| time.duration_since(SystemTime::UNIX_EPOCH).ok())
        else {
            continue;
        };
        let key = format!("{}|{}|{}", rom.file_path, rom.size, modified.as_secs());
        let Some(hash) = cached
            .get(&key)
            .cloned()
            .or_else(|| file_sha1(path, &rom.system))
        else {
            continue;
        };
        names_by_hash
            .entry(hash.clone())
            .or_default()
            .push(rom.display_name.clone());
        kept.insert(key, hash);
    }
    if kept != cached {
        if let Ok(json) = serde_json::to_string(&kept) {
            let _ = std::fs::write(&cache_path, json);
        }
    }
    names_by_hash
}

/// A port as the Apps tab shows it.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortStatus {
    pub id: String,
    pub name: String,
    pub platform: String,
    pub kind: Option<String>,
    pub description: String,
    pub cover: Option<String>,
    /// The fork's GitHub page.
    pub url: String,
    pub installed: bool,
    /// What the port needs from the user, such as "Majora's Mask ROM (N64)".
    pub needs: Option<String>,
    /// Library games that provide what it needs.
    pub library_games: Vec<String>,
    /// Whether Pocketsync can install it on this device, which only an Android one can.
    pub install_here: bool,
    /// Whether this phone's Android is new enough. Always true off Android.
    pub supported: bool,
}

/// Every installable port, minus those whose package the curated apps already list.
pub fn overview(
    ports: &[Port],
    installed: &BTreeSet<String>,
    library: &HashMap<String, Vec<String>>,
    curated_packages: &BTreeSet<&str>,
    phone_sdk: Option<u32>,
) -> Vec<PortStatus> {
    ports
        .iter()
        .filter(|port| !curated_packages.contains(port.package.as_str()))
        .map(|port| {
            let library_games = port
                .needs
                .first()
                .map(|needed| {
                    needed
                        .sha1s
                        .iter()
                        .filter_map(|sha1| library.get(sha1))
                        .flatten()
                        .cloned()
                        .collect()
                })
                .unwrap_or_default();
            PortStatus {
                id: port.id.clone(),
                name: port.name.clone(),
                platform: port.platform.clone(),
                kind: port.kind.clone(),
                description: port.description.clone(),
                cover: port.cover.clone(),
                url: format!("https://github.com/{}", port.repo),
                installed: installed.contains(&port.package),
                needs: port.needs.first().map(|needed| needed.label.clone()),
                library_games,
                install_here: phone_sdk.is_some(),
                supported: phone_sdk.is_none_or(|sdk| sdk == 0 || port.min_sdk <= sdk),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const INDEX: &str = r#"{
      "platforms": [{"id": "n64", "name": "Nintendo 64"}],
      "ports": [
        {"id": "mm", "name": "Majora's Mask", "original_platform": "n64", "type": "decomp",
         "description": "Needs your ROM.", "art": {"cover": "https://img/mm.png"},
         "requirements": {"min_sdk": 30},
         "assets": [{"label": "Majora's Mask ROM (N64)", "accepted": [{"sha1": "D6133ACE"}]},
                    {"label": "Mods", "optional": true, "accepted": [{"sha1": "ffff"}]}],
         "forks": [
           {"repo": "a/popular", "package": "com.a", "downloads": 900,
            "release": {"asset": {"url": "https://x/a.apk", "sha256": "aa"}}},
           {"repo": "b/official", "package": "com.b", "downloads": 10, "official": true,
            "release": {"asset": {"url": "https://x/b.apk", "sha256": "bb"}}},
           {"repo": "c/norelease", "package": "com.c", "official": true, "verified": true}
         ]},
        {"id": "pc", "name": "Some PC port", "original_platform": "pc",
         "forks": [{"repo": "d/d", "package": "com.d", "release": {"asset": {"url": "https://x/d.apk"}}}]},
        {"id": "gone", "name": "No release", "forks": [{"repo": "e/e", "package": "com.e"}]},
        {"id": "dupe", "name": "Cocoon", "forks": [{"repo": "f/f", "package": "rip.moth.cocoonshell",
         "release": {"asset": {"url": "https://x/f.apk"}}}]}
      ]
    }"#;

    #[test]
    fn keeps_installable_ports_and_prefers_the_official_fork() {
        let ports = parse(INDEX).unwrap();
        assert_eq!(
            ports
                .iter()
                .map(|port| port.id.as_str())
                .collect::<Vec<_>>(),
            ["mm", "pc", "dupe"]
        );
        let mm = &ports[0];
        assert_eq!(
            (mm.repo.as_str(), mm.package.as_str()),
            ("b/official", "com.b")
        );
        assert_eq!(mm.platform, "Nintendo 64");
        assert_eq!(ports[1].platform, "pc");
        assert_eq!(ports[2].platform, "Other");
        assert_eq!(
            mm.needs,
            vec![Needed {
                label: "Majora's Mask ROM (N64)".into(),
                sha1s: vec!["d6133ace".into()]
            }]
        );
        assert_eq!(mm.min_sdk, 30);
    }

    #[test]
    fn marks_what_the_library_unlocks_and_what_is_installed() {
        let ports = parse(INDEX).unwrap();
        let library = HashMap::from([(
            "d6133ace".to_string(),
            vec!["Majora's Mask (USA)".to_string()],
        )]);
        let installed = BTreeSet::from(["com.d".to_string()]);
        let curated = BTreeSet::from(["rip.moth.cocoonshell"]);
        let shown = overview(&ports, &installed, &library, &curated, Some(29));
        assert_eq!(shown.len(), 2);
        assert_eq!(shown[0].library_games, ["Majora's Mask (USA)"]);
        assert_eq!(shown[0].needs.as_deref(), Some("Majora's Mask ROM (N64)"));
        assert_eq!(shown[0].url, "https://github.com/b/official");
        assert!(!shown[0].supported);
        assert!(!shown[0].installed);
        assert!(shown[1].installed);
        assert!(shown[1].library_games.is_empty());
        assert!(shown[0].install_here);

        let on_a_computer = overview(&ports, &installed, &library, &curated, None);
        assert!(!on_a_computer[0].install_here);
        assert!(on_a_computer[0].supported);
        assert_eq!(on_a_computer[0].library_games, ["Majora's Mask (USA)"]);
    }

    #[test]
    fn hashes_n64_dumps_in_z64_order() {
        let z64 = [0x80, 0x37, 0x12, 0x40, 1, 2, 3, 4];
        let mut v64 = [0x37, 0x80, 0x40, 0x12, 2, 1, 4, 3];
        let mut n64 = [0x40, 0x12, 0x37, 0x80, 4, 3, 2, 1];
        to_z64(&mut v64);
        to_z64(&mut n64);
        assert_eq!(v64, z64);
        assert_eq!(n64, z64);
    }
}
