use std::collections::BTreeMap;
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};

use super::launch::CpuArch;

/// Where PCSX2 keeps PCSX2.ini on a Mac. It reads its BIOS, memory card and save state folders from it.
pub const PCSX2_MACOS_INI: &str = "~/Library/Application Support/PCSX2/inis/PCSX2.ini";
/// PPSSPP's macOS bundle identifier, the `defaults` domain that holds its memory stick setting.
pub const PPSSPP_BUNDLE_ID: &str = "org.ppsspp.ppsspp";
/// DuckStation's settings on a Mac, where it reads its BIOS, memory card and save state folders.
pub const DUCKSTATION_MACOS_INI: &str = "~/Library/Application Support/DuckStation/settings.ini";
/// Azahar's Qt settings on a Mac. Its custom storage keys move the NAND and SD card folders.
pub const AZAHAR_MACOS_INI: &str = "~/Library/Application Support/Azahar/config/qt-config.ini";

/// The renderer's `EmulatorId`. Every emulator the catalog names must be one Pokketsync knows.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EmulatorId {
    Retroarch,
    Ppsspp,
    Pcsx2,
    Aethersx2,
    Armsx2,
    Dolphin,
    Duckstation,
    Azahar,
    Eden,
    Cemu,
}

impl EmulatorId {
    pub fn as_str(self) -> &'static str {
        match self {
            EmulatorId::Retroarch => "retroarch",
            EmulatorId::Ppsspp => "ppsspp",
            EmulatorId::Pcsx2 => "pcsx2",
            EmulatorId::Aethersx2 => "aethersx2",
            EmulatorId::Armsx2 => "armsx2",
            EmulatorId::Dolphin => "dolphin",
            EmulatorId::Duckstation => "duckstation",
            EmulatorId::Azahar => "azahar",
            EmulatorId::Eden => "eden",
            EmulatorId::Cemu => "cemu",
        }
    }
}

/// An operating system Pokketsync runs on, each with its own emulator for a system.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Macos,
    /// Linux, SteamOS included, where emulators come from Flathub.
    Linux,
    Windows,
    Android,
}

impl Platform {
    /// The platform this build runs on.
    pub fn current() -> Platform {
        if cfg!(target_os = "macos") {
            Platform::Macos
        } else if cfg!(target_os = "windows") {
            Platform::Windows
        } else if cfg!(target_os = "android") {
            Platform::Android
        } else {
            Platform::Linux
        }
    }
}

/// What plays a system on a platform.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Player {
    /// RetroArch with this libretro core.
    Libretro { core: &'static str },
    /// An emulator that opens the game itself.
    Standalone(EmulatorId),
}

impl Player {
    pub fn emulator(self) -> EmulatorId {
        match self {
            Player::Libretro { .. } => EmulatorId::Retroarch,
            Player::Standalone(id) => id,
        }
    }
}

/// Where to get the emulator itself. A `Dmg` holds the app bundle at its root, named like
/// `app_paths`. A `TarXz` or `Zip` holds one app bundle under any name, such as a versioned one, at
/// its root or one folder down.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum InstallSource {
    Dmg(String),
    TarXz(String),
    Zip(String),
}

/// How the emulator runs on a Mac. `~` stands for the user's home folder.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MacHost {
    /// Install locations in the order installs try them. Any one present means it is installed.
    pub app_paths: Vec<String>,
    /// The executable, relative to the app bundle.
    pub binary: String,
    pub install: Option<InstallSource>,
    /// The version `install` downloads, as the app's Info.plist reports it.
    #[serde(default)]
    pub version: Option<String>,
    /// The CPUs the app runs on, `arm64` or `x64`. Empty means both.
    #[serde(default)]
    pub archs: Vec<CpuArch>,
    /// What to know before playing with it, such as a build its makers call experimental.
    #[serde(default)]
    pub note: Option<String>,
}

impl MacHost {
    /// Whether the app runs on a Mac with this CPU.
    pub fn runs_on(&self, arch: CpuArch) -> bool {
        self.archs.is_empty() || self.archs.contains(&arch)
    }
}

/// An emulator installed from Flathub. SteamOS's root filesystem is read-only, so Linux uses Flatpak.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct FlatpakHost {
    pub flatpak: String,
}

/// An emulator that has a Windows build. Pokketsync doesn't install or launch it there yet.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct WindowsApp {}

/// An emulator's Android app.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct AndroidApp {
    pub package: String,
    pub install: Option<AndroidInstall>,
    /// The version name of the APK `install` downloads. Play Store apps update themselves.
    #[serde(default)]
    pub version: Option<String>,
    pub launch: Option<AndroidLaunch>,
    #[serde(default, rename = "systemFiles")]
    pub system_files: Option<AppSystemFiles>,
    /// What the app asks the first time it opens, which opening a game skips. Pokketsync opens
    /// the app right after installing it, so the user does this then.
    #[serde(default, rename = "firstRun")]
    pub first_run: Option<String>,
}

/// Where an app reads system files from, and which library files go there.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct AppSystemFiles {
    #[serde(flatten)]
    pub into: SystemFilesFolder,
    #[serde(default)]
    pub copy: Vec<CopyRule>,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SystemFilesFolder {
    /// The app's own folder, shared through its documents provider with this authority.
    /// Pokketsync copies the files in once the user grants it that folder.
    Provider(String),
    /// A folder in shared storage the app reads, which Pokketsync writes to directly.
    Folder(String),
    /// The app only reads a folder the user picks in its settings, under this setting's name.
    /// Installing a game already puts the library's BIOS in the phone's Pocketsync/bios.
    PickInApp(String),
}

/// Copy `from`, a file or folder in the library's bios folder, to `to` in the app's folder.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct CopyRule {
    pub from: String,
    pub to: String,
    /// The app crashes without it, so Pokketsync won't open a game until the library has it.
    #[serde(default)]
    pub required: bool,
}

/// The intent that opens a game in the app, as ES-DE starts it. In any value, `{romPath}` stands
/// for the game file's path, `{romUri}` for a content URI Pokketsync grants the app, and `{core}`
/// for the RetroArch core.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AndroidLaunch {
    /// The activity class, relative to the package when it starts with `.`.
    pub activity: String,
    /// Activities to try, in order, when the installed version has no `activity`.
    #[serde(default)]
    pub fallback_activities: Vec<String>,
    pub action: Option<String>,
    pub category: Option<String>,
    pub data: Option<String>,
    #[serde(default)]
    pub extras: BTreeMap<String, String>,
    #[serde(default)]
    pub bool_extras: BTreeMap<String, bool>,
    /// Start the activity in a fresh task, so a game already running in the app gives way.
    #[serde(default)]
    pub clear_task: bool,
    /// The permission the app needs to read a game it gets by path. Without it, Pokketsync opens
    /// the app on its own, where it asks for the permission.
    pub read_permission: Option<String>,
}

/// Where to get the Android app: the official APK, which Android's installer asks the user to
/// confirm, or the app's Play Store page when the emulator ships nowhere else.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AndroidInstall {
    Apk(String),
    /// Official APKs built for different Android versions, newest first.
    ApkBySdk(Vec<SdkApk>),
    PlayStore,
}

/// An APK for phones running at least this Android API level.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct SdkApk {
    #[serde(rename = "minSdk")]
    pub min_sdk: u32,
    pub url: String,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct EmulatorDef {
    #[serde(skip_deserializing, default = "placeholder_id")]
    pub id: EmulatorId,
    pub name: String,
    /// Where people get the emulator themselves.
    pub homepage: Option<String>,
    pub macos: Option<MacHost>,
    pub linux: Option<FlatpakHost>,
    pub windows: Option<WindowsApp>,
    pub android: Option<AndroidApp>,
}

fn placeholder_id() -> EmulatorId {
    EmulatorId::Retroarch
}

#[derive(Debug, Deserialize)]
struct PlayerEntry {
    emulator: EmulatorId,
    core: Option<String>,
}

#[derive(Debug, Deserialize)]
struct CatalogFile {
    emulators: BTreeMap<EmulatorId, EmulatorDef>,
    platforms: BTreeMap<Platform, BTreeMap<String, PlayerEntry>>,
}

/// The emulator catalog: each emulator's installs per platform, and which emulator plays each
/// system on each platform. It ships as the data file below so a choice changes without code.
pub struct Catalog {
    emulators: BTreeMap<EmulatorId, EmulatorDef>,
    players: BTreeMap<Platform, BTreeMap<String, Player>>,
}

const CATALOG_JSON: &str =
    include_str!("../../../app/packages/device-profiles/emulators/emulators.json");

impl Catalog {
    pub fn parse(json: &str) -> Result<Catalog, String> {
        let file: CatalogFile = serde_json::from_str(json).map_err(|err| err.to_string())?;
        let mut emulators = file.emulators;
        for (id, def) in emulators.iter_mut() {
            def.id = *id;
        }
        let mut players = BTreeMap::new();
        for (platform, systems) in file.platforms {
            let mut by_system = BTreeMap::new();
            for (system, entry) in systems {
                if !emulators.contains_key(&entry.emulator) {
                    return Err(format!(
                        "{system} plays in {:?}, which the catalog lacks",
                        entry.emulator
                    ));
                }
                let player = match (entry.emulator, entry.core) {
                    (EmulatorId::Retroarch, Some(core)) => Player::Libretro {
                        core: Box::leak(core.into_boxed_str()),
                    },
                    (EmulatorId::Retroarch, None) => {
                        return Err(format!("{system} plays in RetroArch with no core"))
                    }
                    (id, None) => Player::Standalone(id),
                    (_, Some(_)) => {
                        return Err(format!("{system} names a core for a standalone emulator"))
                    }
                };
                by_system.insert(system, player);
            }
            players.insert(platform, by_system);
        }
        Ok(Catalog { emulators, players })
    }
}

fn catalog() -> &'static Catalog {
    static CATALOG: OnceLock<Catalog> = OnceLock::new();
    CATALOG.get_or_init(|| Catalog::parse(CATALOG_JSON).expect("emulators.json is valid"))
}

/// The emulator that plays `system` on `platform`, or `None` when the catalog has none.
pub fn player(platform: Platform, system: &str) -> Option<Player> {
    catalog().players.get(&platform)?.get(system).copied()
}

pub fn emulator(id: EmulatorId) -> &'static EmulatorDef {
    catalog()
        .emulators
        .get(&id)
        .unwrap_or_else(|| panic!("emulators.json has no entry for {}", id.as_str()))
}

/// Where RetroArch keeps libretro cores on a Mac, and where to download a missing one per CPU.
/// `{core}` stands for the core's name, `~` for the user's home folder.
pub struct MacCores {
    pub dir: &'static str,
    pub download_arm64: &'static str,
    pub download_x64: &'static str,
}

/// The same for RetroArch's Flatpak. The Deck is x86_64 only.
pub struct FlatpakCores {
    pub dir: &'static str,
    pub download: &'static str,
}

pub const MACOS_CORES: MacCores = MacCores {
    dir: "~/Library/Application Support/RetroArch/cores",
    download_arm64:
        "https://buildbot.libretro.com/nightly/apple/osx/arm64/latest/{core}_libretro.dylib.zip",
    download_x64:
        "https://buildbot.libretro.com/nightly/apple/osx/x86_64/latest/{core}_libretro.dylib.zip",
};

/// Android's cores, which Pokketsync keeps in its own folder and Pokketsync's RetroArch build copies
/// into its private one at launch (retroarch/android).
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub const ANDROID_CORES_DOWNLOAD: &str =
    "https://buildbot.libretro.com/nightly/android/latest/arm64-v8a/{core}_libretro_android.so.zip";

pub const STEAMOS_CORES: FlatpakCores = FlatpakCores {
    dir: "~/.var/app/org.libretro.RetroArch/config/retroarch/cores",
    download: "https://buildbot.libretro.com/nightly/linux/x86_64/latest/{core}_libretro.so.zip",
};

#[cfg(test)]
mod tests {
    use super::*;

    const PLATFORMS: [Platform; 4] = [
        Platform::Macos,
        Platform::Linux,
        Platform::Windows,
        Platform::Android,
    ];

    /// The systems a platform plays, each with its player.
    fn players(platform: Platform) -> impl Iterator<Item = (&'static str, Player)> {
        catalog()
            .players
            .get(&platform)
            .into_iter()
            .flatten()
            .map(|(system, player)| (system.as_str(), *player))
    }

    #[test]
    fn keeps_eden_off_intel_macs() {
        let eden = emulator(EmulatorId::Eden).macos.as_ref().unwrap();
        assert!(eden.runs_on(CpuArch::Arm64));
        assert!(!eden.runs_on(CpuArch::X64));
        let cemu = emulator(EmulatorId::Cemu).macos.as_ref().unwrap();
        assert!(cemu.runs_on(CpuArch::Arm64) && cemu.runs_on(CpuArch::X64));
    }

    #[test]
    fn picks_each_platforms_own_emulator_for_a_system() {
        use EmulatorId::*;
        let emulator_for = |platform, system| player(platform, system).map(Player::emulator);
        assert_eq!(emulator_for(Platform::Macos, "ps2"), Some(Pcsx2));
        assert_eq!(emulator_for(Platform::Android, "ps2"), Some(Armsx2));
        assert_eq!(emulator_for(Platform::Android, "switch"), Some(Eden));
        assert_eq!(emulator_for(Platform::Macos, "switch"), Some(Eden));
        assert_eq!(emulator_for(Platform::Macos, "wiiu"), Some(Cemu));
        assert_eq!(emulator_for(Platform::Android, "gc"), Some(Dolphin));
        assert_eq!(emulator_for(Platform::Windows, "psx"), Some(Duckstation));
        assert_eq!(emulator_for(Platform::Windows, "switch"), Some(Eden));
        assert_eq!(
            player(Platform::Macos, "snes"),
            Some(Player::Libretro { core: "snes9x" })
        );
        assert_eq!(
            player(Platform::Macos, "psp"),
            Some(Player::Standalone(Ppsspp))
        );
    }

    #[test]
    fn routes_only_known_systems_with_well_formed_core_names() {
        for platform in PLATFORMS {
            for (system, player) in players(platform) {
                assert!(
                    crate::systems::get(system).is_some(),
                    "{platform:?} {system}"
                );
                if let Player::Libretro { core } = player {
                    assert!(
                        core.chars()
                            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_'),
                        "{platform:?} {system}"
                    );
                }
            }
        }
    }

    #[test]
    fn every_emulator_a_platform_plays_in_runs_on_that_platform() {
        for platform in PLATFORMS {
            for (system, player) in players(platform) {
                let def = emulator(player.emulator());
                let runs = match platform {
                    Platform::Macos => def.macos.is_some(),
                    Platform::Linux => def.linux.is_some(),
                    Platform::Windows => def.windows.is_some(),
                    Platform::Android => def.android.is_some(),
                };
                assert!(
                    runs,
                    "{} plays {system} on {platform:?} but has no build there",
                    def.name
                );
            }
        }
    }

    #[test]
    fn every_pinned_download_names_the_version_it_installs() {
        for def in catalog().emulators.values() {
            if let Some(MacHost {
                install:
                    Some(
                        InstallSource::Dmg(url)
                        | InstallSource::TarXz(url)
                        | InstallSource::Zip(url),
                    ),
                version,
                ..
            }) = &def.macos
            {
                let rolling = url.contains("/latest/");
                assert_eq!(version.is_none(), rolling, "{} macOS: {url}", def.name);
            }
            if let Some(AndroidApp {
                install: Some(AndroidInstall::Apk(_) | AndroidInstall::ApkBySdk(_)),
                version,
                ..
            }) = &def.android
            {
                assert!(version.is_some(), "{} Android", def.name);
            }
        }
    }

    #[test]
    fn rejects_a_catalog_that_names_a_missing_emulator_or_core() {
        let missing =
            r#"{"emulators": {}, "platforms": {"macos": {"psp": {"emulator": "ppsspp"}}}}"#;
        assert!(Catalog::parse(missing).is_err());
        let no_core = r#"{"emulators": {"retroarch": {"name": "RetroArch"}},
            "platforms": {"macos": {"nes": {"emulator": "retroarch"}}}}"#;
        assert!(Catalog::parse(no_core).is_err());
    }
}
