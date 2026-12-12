use std::cmp::Ordering;
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Deserialize;

use super::catalog::{emulator, EmulatorDef, EmulatorId, Platform};

/// The catalog on Pokketsync's main branch. Maintainers bump an emulator's version and download
/// there, and every copy of the app offers the update without a new release of its own.
const LATEST_CATALOG_URL: &str = "https://raw.githubusercontent.com/jsartisan/pokketsync/main/app/packages/device-profiles/emulators/emulators.json";
const FETCH_TIMEOUT: Duration = Duration::from_secs(5);
const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);
const RETRY_AFTER_FAILURE: Duration = Duration::from_secs(10 * 60);

/// Whether `installed` is an older release than `latest`. Versions that don't both start with a
/// number, such as DuckStation's rolling builds, never count as older.
pub fn is_older(installed: &str, latest: &str) -> bool {
    match (parts(installed), parts(latest)) {
        (Some(installed), Some(latest)) => compare(&installed, &latest) == Ordering::Less,
        _ => false,
    }
}

#[derive(Debug, PartialEq, Eq)]
enum Part<'a> {
    Number(u64),
    Letters(&'a str),
}

/// Splits `v2.8.2` into 2, 8, 2 and `2609b` into 2609, b. Separators carry no meaning.
fn parts(version: &str) -> Option<Vec<Part<'_>>> {
    let version = version.trim().trim_start_matches(['v', 'V']);
    if !version.starts_with(|c: char| c.is_ascii_digit()) {
        return None;
    }
    let mut parts = Vec::new();
    let mut rest = version;
    while let Some(start) = rest.find(|c: char| c.is_ascii_alphanumeric()) {
        rest = &rest[start..];
        let digits = rest.starts_with(|c: char| c.is_ascii_digit());
        let end = rest
            .find(|c: char| !c.is_ascii_alphanumeric() || c.is_ascii_digit() != digits)
            .unwrap_or(rest.len());
        let run = &rest[..end];
        parts.push(match run.parse() {
            Ok(number) if digits => Part::Number(number),
            _ => Part::Letters(run),
        });
        rest = &rest[end..];
    }
    Some(parts)
}

fn compare(a: &[Part], b: &[Part]) -> Ordering {
    for (a, b) in a.iter().zip(b) {
        let order = match (a, b) {
            (Part::Number(a), Part::Number(b)) => a.cmp(b),
            (Part::Letters(a), Part::Letters(b)) => a.cmp(b),
            (Part::Number(_), Part::Letters(_)) => Ordering::Greater,
            (Part::Letters(_), Part::Number(_)) => Ordering::Less,
        };
        if order != Ordering::Equal {
            return order;
        }
    }
    a.len().cmp(&b.len())
}

/// Each emulator's entry in the latest catalog.
pub type Releases = BTreeMap<EmulatorId, EmulatorDef>;

#[derive(Deserialize)]
struct LatestFile {
    emulators: BTreeMap<String, serde_json::Value>,
}

/// Reads the emulators out of a catalog, skipping any this build doesn't know or can't read, so a
/// newer catalog never hides the releases an older app understands.
pub fn parse_releases(json: &str) -> Releases {
    let Ok(file) = serde_json::from_str::<LatestFile>(json) else {
        return Releases::new();
    };
    file.emulators
        .into_iter()
        .filter_map(|(id, def)| {
            let id: EmulatorId = serde_json::from_value(serde_json::Value::String(id)).ok()?;
            let mut def: EmulatorDef = serde_json::from_value(def).ok()?;
            def.id = id;
            Some((id, def))
        })
        .collect()
}

/// The built-in entry with its downloads and versions taken from the latest catalog. Paths, launch
/// settings and everything else stay as this build knows them.
pub fn merge_release(builtin: &EmulatorDef, latest: Option<&EmulatorDef>) -> EmulatorDef {
    let mut merged = builtin.clone();
    let Some(latest) = latest else {
        return merged;
    };
    if let (Some(mac), Some(latest_mac)) = (merged.macos.as_mut(), latest.macos.as_ref()) {
        if latest_mac.install.is_some() {
            mac.install = latest_mac.install.clone();
            mac.version = latest_mac.version.clone();
        }
    }
    if let (Some(app), Some(latest_app)) = (merged.android.as_mut(), latest.android.as_ref()) {
        if app.package == latest_app.package && latest_app.install.is_some() {
            app.install = latest_app.install.clone();
            app.version = latest_app.version.clone();
        }
    }
    merged
}

/// The version `def` installs on `platform`, when the catalog names one.
pub fn release_version(def: &EmulatorDef, platform: Platform) -> Option<&str> {
    match platform {
        Platform::Macos => def.macos.as_ref()?.version.as_deref(),
        Platform::Android => def.android.as_ref()?.version.as_deref(),
        Platform::Linux | Platform::Windows => None,
    }
}

struct Checked {
    at: Instant,
    ok: bool,
    releases: Arc<Releases>,
}

/// The latest catalog's releases, fetched at most every six hours. Offline, it is empty and the
/// built-in catalog's versions stand.
pub fn latest_releases() -> Arc<Releases> {
    static CACHE: Mutex<Option<Checked>> = Mutex::new(None);
    let mut cache = CACHE
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if let Some(checked) = cache.as_ref() {
        let fresh_for = if checked.ok {
            CHECK_EVERY
        } else {
            RETRY_AFTER_FAILURE
        };
        if checked.at.elapsed() < fresh_for {
            return checked.releases.clone();
        }
    }
    let fetched = fetch_latest_catalog();
    if let Err(err) = &fetched {
        log::warn!("Couldn't check for emulator updates: {err}");
    }
    let checked = Checked {
        at: Instant::now(),
        ok: fetched.is_ok(),
        releases: Arc::new(
            fetched
                .map(|json| parse_releases(&json))
                .unwrap_or_default(),
        ),
    };
    let releases = checked.releases.clone();
    *cache = Some(checked);
    releases
}

fn fetch_latest_catalog() -> Result<String, String> {
    let response = crate::http::blocking_client()
        .get(LATEST_CATALOG_URL)
        .timeout(FETCH_TIMEOUT)
        .send()
        .map_err(|err| err.to_string())?;
    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status().as_u16()));
    }
    response.text().map_err(|err| err.to_string())
}

/// The emulator as the newest catalog Pokketsync can reach describes it.
pub fn latest(id: EmulatorId, releases: &Releases) -> EmulatorDef {
    merge_release(emulator(id), releases.get(&id))
}

#[cfg(test)]
mod tests {
    use super::super::catalog::InstallSource;
    use super::*;

    #[test]
    fn orders_the_versions_each_emulator_reports() {
        assert!(is_older("1.22.2", "1.22.10"));
        assert!(is_older("v2.8.2", "2.9.0"));
        assert!(is_older("2609", "2609b"));
        assert!(is_older("2609b", "2612"));
        assert!(is_older("2127.1", "2128"));
        assert!(!is_older("1.20.4", "1.20.4"));
        assert!(!is_older("v2.8.2", "2.8.2"));
        assert!(!is_older("2612", "2609b"));
    }

    #[test]
    fn never_offers_an_update_over_a_version_it_cannot_read() {
        assert!(!is_older("0.1-13119-g77844bb79", "latest"));
        assert!(!is_older("", "1.0"));
        assert!(!is_older("nightly", "1.0"));
    }

    const LATEST: &str = r#"{
        "emulators": {
            "ppsspp": {
                "name": "PPSSPP",
                "macos": {
                    "appPaths": ["/Applications/Renamed.app"],
                    "binary": "Contents/MacOS/Renamed",
                    "install": {"dmg": "https://www.ppsspp.org/files/1_21_0/PPSSPP_macOS.dmg"},
                    "version": "1.21.0"
                },
                "android": {
                    "package": "org.ppsspp.ppsspp",
                    "install": {"apk": "https://www.ppsspp.org/files/1_21_0/ppsspp.apk"},
                    "version": "1.21.0"
                }
            },
            "someday": {"name": "An emulator this build has never heard of"},
            "dolphin": {"name": "Dolphin", "macos": {"install": {"futureFormat": "x"}}}
        },
        "platforms": {"macos": {"psp": {"emulator": "someday"}}}
    }"#;

    #[test]
    fn takes_newer_downloads_from_the_latest_catalog_and_skips_what_it_cannot_read() {
        let releases = parse_releases(LATEST);
        assert_eq!(releases.keys().collect::<Vec<_>>(), [&EmulatorId::Ppsspp]);

        let ppsspp = latest(EmulatorId::Ppsspp, &releases);
        let mac = ppsspp.macos.as_ref().unwrap();
        assert_eq!(
            mac.install,
            Some(InstallSource::Dmg(
                "https://www.ppsspp.org/files/1_21_0/PPSSPP_macOS.dmg".into()
            ))
        );
        assert_eq!(release_version(&ppsspp, Platform::Macos), Some("1.21.0"));
        assert_eq!(release_version(&ppsspp, Platform::Android), Some("1.21.0"));
        assert_eq!(
            mac.app_paths[0], "/Applications/PPSSPPSDL.app",
            "install paths stay as this build knows them"
        );

        let dolphin = latest(EmulatorId::Dolphin, &releases);
        assert_eq!(&dolphin, emulator(EmulatorId::Dolphin));
        assert_eq!(release_version(&dolphin, Platform::Macos), Some("2609b"));
    }

    #[test]
    fn an_unreadable_catalog_leaves_the_built_in_releases() {
        assert!(parse_releases("<html>rate limited</html>").is_empty());
        assert_eq!(
            &latest(EmulatorId::Retroarch, &Releases::new()),
            emulator(EmulatorId::Retroarch)
        );
    }
}
