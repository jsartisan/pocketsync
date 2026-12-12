//! Emulator apps on Android. Pokketsync downloads an emulator's official APK and hands it to
//! Android's installer, which asks the user to confirm, or opens its Play Store page.
#![cfg_attr(not(target_os = "android"), allow(dead_code))]

use std::collections::BTreeMap;

use serde::Serialize;

use super::catalog::{emulator, AndroidInstall, CopyRule, EmulatorDef, Player};
use super::install::InstallError;

#[derive(Debug, PartialEq)]
pub enum AppInstall {
    Apk { url: String, package: String },
    PlayStore { package: String },
}

/// The phone's Android API level, or 0 when Android won't say.
pub fn device_sdk() -> u32 {
    std::process::Command::new("getprop")
        .arg("ro.build.version.sdk")
        .output()
        .ok()
        .and_then(|out| String::from_utf8_lossy(&out.stdout).trim().parse().ok())
        .unwrap_or(0)
}

pub fn plan_install(emulator: &EmulatorDef, sdk: u32) -> Result<AppInstall, InstallError> {
    let app = emulator
        .android
        .as_ref()
        .ok_or(InstallError::UnsupportedHost)?;
    let package = app.package.clone();
    match &app.install {
        Some(AndroidInstall::Apk(url)) => Ok(AppInstall::Apk {
            url: url.clone(),
            package,
        }),
        Some(AndroidInstall::ApkBySdk(apks)) => apks
            .iter()
            .find(|apk| apk.min_sdk <= sdk)
            .map(|apk| AppInstall::Apk {
                url: apk.url.clone(),
                package,
            })
            .ok_or(InstallError::NoInstallSource),
        Some(AndroidInstall::PlayStore) => Ok(AppInstall::PlayStore { package }),
        None => Err(InstallError::NoInstallSource),
    }
}

/// The intent the plugin starts. `{romUri}` is left for the plugin, which makes the URI and
/// grants the app access to it.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchIntent {
    #[serde(rename = "packageName")]
    pub package: String,
    /// Activities to try in order. Versions of one app can name their activity differently.
    pub activities: Vec<String>,
    pub action: Option<String>,
    pub category: Option<String>,
    pub data: Option<String>,
    pub extras: BTreeMap<String, String>,
    pub bool_extras: BTreeMap<String, bool>,
    pub clear_task: bool,
    pub read_permission: Option<String>,
    pub rom_path: String,
}

/// What the plugin started: the game, or the app on its own screen so it asks for the permission
/// it needs to read games.
#[derive(Debug, PartialEq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Opened {
    Game,
    App,
}

/// The intent that opens `rom_path` in the app that plays the system, or `None` when the catalog
/// doesn't say how to start that app.
/// Where Pokketsync keeps a downloaded RetroArch core on the phone.
pub fn core_path(local_root: &str, core: &str) -> String {
    format!("{local_root}/cores/{core}_libretro_android.so")
}

/// `core_file` fills `{coreFile}`: the core Pokketsync downloaded, for RetroArch to copy in.
pub fn launch_intent(player: Player, rom_path: &str, core_file: &str) -> Option<LaunchIntent> {
    let app = emulator(player.emulator()).android.as_ref()?;
    let launch = app.launch.as_ref()?;
    let core = match player {
        Player::Libretro { core } => core,
        Player::Standalone(_) => "",
    };
    let fill = |value: &String| {
        value
            .replace("{romPath}", rom_path)
            .replace("{coreFile}", core_file)
            .replace("{core}", core)
    };
    let qualify = |activity: &String| match activity.strip_prefix('.') {
        Some(_) => format!("{}{activity}", app.package),
        None => activity.clone(),
    };
    let activities = std::iter::once(&launch.activity)
        .chain(&launch.fallback_activities)
        .map(qualify)
        .collect();
    Some(LaunchIntent {
        package: app.package.clone(),
        activities,
        action: launch.action.clone(),
        category: launch.category.clone(),
        data: launch.data.as_ref().map(fill),
        extras: launch
            .extras
            .iter()
            .map(|(key, value)| (key.clone(), fill(value)))
            .collect(),
        bool_extras: launch.bool_extras.clone(),
        clear_task: launch.clear_task,
        read_permission: launch.read_permission.clone(),
        rom_path: rom_path.to_string(),
    })
}

/// One file to copy into an app's folder: `from` inside the bios folder, `to` inside the app's.
#[derive(Debug, PartialEq, Serialize)]
pub struct AppFile {
    pub from: String,
    pub to: String,
}

/// The required files neither `exists` nor `list` finds.
pub fn missing_files(
    rules: &[CopyRule],
    exists: impl Fn(&str) -> bool,
    list: impl Fn(&str) -> Option<Vec<String>>,
) -> Vec<&str> {
    rules
        .iter()
        .filter(|rule| rule.required && !exists(&rule.from) && list(&rule.from).is_none())
        .map(|rule| rule.from.as_str())
        .collect()
}

/// The files the copy rules name. A rule whose `from` is a folder copies each file in it, and a
/// rule whose source the library lacks copies nothing. `list` gives a folder's file names, or
/// `None` when `from` is a file.
pub fn app_files(
    rules: &[CopyRule],
    exists: impl Fn(&str) -> bool,
    list: impl Fn(&str) -> Option<Vec<String>>,
) -> Vec<AppFile> {
    let mut files = Vec::new();
    for rule in rules {
        if let Some(names) = list(&rule.from) {
            for name in names {
                files.push(AppFile {
                    from: format!("{}/{name}", rule.from),
                    to: format!("{}/{name}", rule.to),
                });
            }
            continue;
        }
        if exists(&rule.from) {
            files.push(AppFile {
                from: rule.from.clone(),
                to: rule.to.clone(),
            });
        }
    }
    files
}

#[cfg(target_os = "android")]
pub mod plugin {
    use std::sync::OnceLock;

    use serde::{de::DeserializeOwned, Deserialize, Serialize};
    use tauri::plugin::{Builder, PluginHandle, TauriPlugin};
    use tauri::Wry;

    static PLUGIN: OnceLock<PluginHandle<Wry>> = OnceLock::new();

    /// Registers `EmulatorAppsPlugin.kt` from the Android project.
    pub fn init() -> TauriPlugin<Wry> {
        Builder::<Wry>::new("pocketsync-emulator-apps")
            .setup(|_app, api| {
                let handle = api.register_android_plugin("app.pocketsync", "EmulatorAppsPlugin")?;
                let _ = PLUGIN.set(handle);
                Ok(())
            })
            .build()
    }

    fn call<T: DeserializeOwned>(command: &str, args: impl Serialize) -> Result<T, String> {
        PLUGIN
            .get()
            .ok_or_else(|| "The Android emulator plugin is not loaded".to_string())?
            .run_mobile_plugin::<T>(command, args)
            .map_err(|err| err.to_string())
    }

    #[derive(Serialize)]
    struct Packages<'a> {
        packages: &'a [&'a str],
    }

    #[derive(Deserialize)]
    struct Installed {
        installed: Vec<String>,
        #[serde(default)]
        versions: std::collections::BTreeMap<String, String>,
    }

    /// The app's version name, or `Some(None)` for an installed app that reports none.
    pub fn installed_version(package: &str) -> Option<Option<String>> {
        let mut result = call::<Installed>(
            "installedPackages",
            Packages {
                packages: &[package],
            },
        )
        .ok()?;
        result
            .installed
            .iter()
            .any(|name| name == package)
            .then(|| result.versions.remove(package))
    }

    /// The packages among `packages` that are on the phone, asked in one call.
    pub fn installed_packages(packages: &[&str]) -> std::collections::BTreeSet<String> {
        call::<Installed>("installedPackages", Packages { packages })
            .map(|result| result.installed.into_iter().collect())
            .unwrap_or_default()
    }

    pub fn is_installed(package: &str) -> bool {
        installed_version(package).is_some()
    }

    #[derive(Serialize)]
    struct Apk<'a> {
        path: &'a str,
    }

    #[derive(Deserialize)]
    struct Done {}

    /// Opens Android's installer for the APK and returns once the user leaves it.
    pub fn install_apk(path: &str) -> Result<(), String> {
        call::<Done>("installApk", Apk { path }).map(|_| ())
    }

    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Package<'a> {
        package_name: &'a str,
    }

    #[derive(Deserialize)]
    struct Launch {
        opened: super::Opened,
    }

    /// Starts the emulator on the game, or on its own screen when it lacks the intent's
    /// `read_permission`.
    pub fn launch(intent: &super::LaunchIntent) -> Result<super::Opened, String> {
        call::<Launch>("launch", intent).map(|launch| launch.opened)
    }

    #[derive(Serialize)]
    struct Push<'a> {
        authority: &'a str,
        files: Vec<super::AppFile>,
    }

    /// Copies each file (`from` an absolute path) into the app's shared folder. The first time,
    /// Android asks the user to allow Pokketsync into that folder.
    pub fn push_to_app(authority: &str, files: Vec<super::AppFile>) -> Result<(), String> {
        call::<Done>("pushToApp", Push { authority, files }).map(|_| ())
    }

    /// Opens the app's own launcher screen.
    pub fn open_app(package: &str) -> Result<(), String> {
        call::<Done>(
            "openApp",
            Package {
                package_name: package,
            },
        )
        .map(|_| ())
    }

    pub fn open_play_store(package: &str) -> Result<(), String> {
        call::<Done>(
            "openPlayStore",
            Package {
                package_name: package,
            },
        )
        .map(|_| ())
    }
}

#[cfg(test)]
mod tests {
    use super::super::catalog::{EmulatorId, SystemFilesFolder};
    use super::*;

    #[test]
    fn copies_the_bios_files_retroarch_cores_read_into_its_system_folder() {
        let spec = emulator(EmulatorId::Retroarch)
            .android
            .as_ref()
            .unwrap()
            .system_files
            .as_ref()
            .unwrap();
        assert_eq!(
            spec.into,
            SystemFilesFolder::Folder("/storage/emulated/0/RetroArch/system".into())
        );
        let files = app_files(&spec.copy, |path| path == "gba_bios.bin", |_| None);
        assert_eq!(
            files,
            [AppFile {
                from: "gba_bios.bin".into(),
                to: "gba_bios.bin".into()
            }]
        );
    }

    #[test]
    fn copies_edens_keys_and_each_firmware_file_the_library_has() {
        let rules = &emulator(EmulatorId::Eden)
            .android
            .as_ref()
            .unwrap()
            .system_files
            .as_ref()
            .unwrap()
            .copy;
        let files = app_files(
            rules,
            |path| path == "switch/prod.keys",
            |path| (path == "switch/firmware").then(|| vec!["a1.nca".to_string()]),
        );
        assert_eq!(
            files,
            [
                AppFile {
                    from: "switch/prod.keys".into(),
                    to: "keys/prod.keys".into()
                },
                AppFile {
                    from: "switch/firmware/a1.nca".into(),
                    to: "nand/system/Contents/registered/a1.nca".into()
                },
            ]
        );
    }

    #[test]
    fn eden_cant_open_games_without_the_prod_keys() {
        let rules = &emulator(EmulatorId::Eden)
            .android
            .as_ref()
            .unwrap()
            .system_files
            .as_ref()
            .unwrap()
            .copy;
        assert_eq!(
            missing_files(rules, |_| false, |_| None),
            ["switch/prod.keys"]
        );
        assert!(missing_files(rules, |path| path == "switch/prod.keys", |_| None).is_empty());
    }

    #[test]
    fn opens_a_game_in_retroarch_by_path_with_its_core() {
        let core = core_path("/storage/emulated/0/Pocketsync", "mgba");
        let intent = launch_intent(
            Player::Libretro { core: "mgba" },
            "/storage/emulated/0/Pocketsync/roms/gba/Zelda.gba",
            &core,
        )
        .unwrap();
        assert_eq!(intent.package, "app.pocketsync.retroarch");
        assert_eq!(
            intent.activities,
            ["com.retroarch.browser.retroactivity.RetroActivityFuture"]
        );
        assert_eq!(
            intent.extras["LIBRETRO"],
            "/storage/emulated/0/Pocketsync/cores/mgba_libretro_android.so"
        );
        assert_eq!(
            intent.extras["ROM"],
            "/storage/emulated/0/Pocketsync/roms/gba/Zelda.gba"
        );
        assert!(intent.extras.contains_key("QUITFOCUS"));
        assert!(!intent.clear_task);
        assert_eq!(
            intent.read_permission.as_deref(),
            Some("android.permission.READ_EXTERNAL_STORAGE")
        );
    }

    #[test]
    fn opens_standalone_apps_with_a_content_uri_the_plugin_grants() {
        let duckstation = launch_intent(
            Player::Standalone(EmulatorId::Duckstation),
            "/x/Crash.chd",
            "",
        )
        .unwrap();
        assert_eq!(
            duckstation.activities,
            ["com.github.stenzek.duckstation.EmulationActivity"]
        );
        assert_eq!(duckstation.extras["bootPath"], "{romUri}");
        assert!(!duckstation.bool_extras["resumeState"]);
        assert!(duckstation.clear_task);

        let eden = launch_intent(Player::Standalone(EmulatorId::Eden), "/x/Zelda.nsp", "").unwrap();
        assert_eq!(eden.data.as_deref(), Some("{romUri}"));
        assert_eq!(
            eden.action.as_deref(),
            Some("android.nfc.action.TECH_DISCOVERED")
        );
    }

    #[test]
    fn installs_official_apks_and_sends_play_store_only_apps_to_the_store() {
        assert_eq!(
            plan_install(emulator(EmulatorId::Eden), 35),
            Ok(AppInstall::Apk {
                url: "https://stable.eden-emu.dev/v0.2.1/Eden-Android-v0.2.1-standard.apk".into(),
                package: "dev.eden.eden_emulator".into(),
            })
        );
        assert_eq!(
            plan_install(emulator(EmulatorId::Duckstation), 35),
            Ok(AppInstall::PlayStore {
                package: "com.github.stenzek.duckstation".into(),
            })
        );
        let armsx2 = |sdk| match plan_install(emulator(EmulatorId::Armsx2), sdk) {
            Ok(AppInstall::Apk { url, package }) => {
                assert_eq!(package, "com.armsx2");
                url.rsplit('-').next().unwrap().to_string()
            }
            other => panic!("expected an APK, got {other:?}"),
        };
        assert_eq!(armsx2(36), "sdk35.apk");
        assert_eq!(armsx2(34), "sdk33.apk");
        assert_eq!(armsx2(30), "sdk30.apk");
        assert_eq!(armsx2(28), "sdk26.apk");
        assert_eq!(
            plan_install(emulator(EmulatorId::Armsx2), 25),
            Err(InstallError::NoInstallSource)
        );
        assert_eq!(
            plan_install(emulator(EmulatorId::Aethersx2), 35),
            Err(InstallError::NoInstallSource)
        );
        assert_eq!(
            plan_install(emulator(EmulatorId::Pcsx2), 35),
            Err(InstallError::UnsupportedHost)
        );
    }
}
