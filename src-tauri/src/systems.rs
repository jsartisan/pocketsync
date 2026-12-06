use std::collections::BTreeMap;
use std::path::Path;
use std::sync::OnceLock;

use regex::Regex;
use serde::Deserialize;

/// The fields of a `systems.json` entry that classifying and hashing a ROM need.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct System {
    pub code: String,
    pub display_name: String,
    pub ra_console_id: Option<u32>,
    extensions: Vec<String>,
    #[serde(default)]
    aliases: Vec<String>,
}

pub const ARCADE: &str = "arcade";
pub const SWITCH: &str = "switch";
pub const RA_CONSOLE_ARCADE: u32 = 27;

fn registry() -> &'static BTreeMap<String, System> {
    static REGISTRY: OnceLock<BTreeMap<String, System>> = OnceLock::new();
    REGISTRY.get_or_init(|| {
        serde_json::from_str(include_str!("../../app/utils/systems/systems.json"))
            .expect("systems.json is valid")
    })
}

pub fn get(code: &str) -> Option<&'static System> {
    registry().get(code)
}

/// `SYSTEM_CODES` in `app/types/system.ts`, in its order, each with its ES-DE folder.
const CODES_AND_ESDE_FOLDERS: &[(&str, &str)] = &[
    ("nes", "nes"),
    ("snes", "snes"),
    ("vb", "virtualboy"),
    ("n64", "n64"),
    ("gc", "gc"),
    ("wii", "wii"),
    ("wiiu", "wiiu"),
    ("switch", "switch"),
    ("gb", "gb"),
    ("gbc", "gbc"),
    ("gba", "gba"),
    ("nds", "nds"),
    ("ndsi", "nds"),
    ("n3ds", "n3ds"),
    ("ngp", "ngpc"),
    ("genesis", "genesis"),
    ("sms", "mastersystem"),
    ("gg", "gamegear"),
    ("psx", "psx"),
    ("ps2", "ps2"),
    ("psp", "psp"),
    ("lynx", "atarilynx"),
    ("atari2600", "atari2600"),
    ("pce", "pcengine"),
    ("msx", "msx"),
    ("ws", "wonderswancolor"),
    ("arcade", "arcade"),
];

/// Every system code, in `SYSTEM_CODES` order.
pub fn codes() -> impl Iterator<Item = &'static str> {
    CODES_AND_ESDE_FOLDERS.iter().map(|(code, _)| *code)
}

/// ES-DE's folder for a system. Unknown codes keep their own name.
pub fn esde_folder(code: &str) -> &str {
    CODES_AND_ESDE_FOLDERS
        .iter()
        .find(|(known, _)| *known == code)
        .map_or(code, |(_, folder)| folder)
}

pub fn display_name(code: &str) -> &str {
    get(code).map_or(code, |system| system.display_name.as_str())
}

/// The lower-cased extension with its dot, as Node's `path.extname` returns it.
pub fn extension(filename: &str) -> String {
    Path::new(filename)
        .extension()
        .map(|ext| format!(".{}", ext.to_string_lossy().to_lowercase()))
        .unwrap_or_default()
}

/// The system a folder stands for, matched against each system's aliases (case insensitive).
pub fn system_for_folder(folder_name: &str) -> Option<&'static str> {
    let name = folder_name.to_lowercase();
    registry()
        .values()
        .find(|system| system.aliases.contains(&name))
        .map(|system| system.code.as_str())
}

/// Folders that hold emulator files rather than games, wherever they sit in a scanned tree: the
/// library's own `bios`, `saves` and `media`, ES-DE's media, and the data Cemu and other emulators
/// keep next to their games. A folder named after a system is never one of them.
const NON_GAME_FOLDERS: &[&str] = &[
    "bios",
    "saves",
    "states",
    "media",
    "downloaded_media",
    "screenshots",
    "pocketsync",
    "tools",
    "storage",
    "hdpacks",
    "graphicpacks",
    "mlc01",
    "shadercache",
    "controllerprofiles",
    "gamelists",
    "themes",
];

pub fn is_non_game_folder(folder_name: &str) -> bool {
    let name = folder_name.to_lowercase();
    NON_GAME_FOLDERS.contains(&name.as_str()) && system_for_folder(&name).is_none()
}

/// The nearest enclosing system folder wins when that system accepts the extension, otherwise
/// the extension decides on its own when only one system uses it.
pub fn classify_rom_file(rom_filename: &str, folder_system: Option<&str>) -> Option<&'static str> {
    let ext = extension(rom_filename);
    let matches: Vec<&'static System> = registry()
        .values()
        .filter(|system| system.extensions.contains(&ext))
        .collect();
    if let Some(folder) = folder_system {
        if let Some(system) = matches.iter().find(|system| system.code == folder) {
            return Some(system.code.as_str());
        }
    }
    match matches.as_slice() {
        [only] => Some(only.code.as_str()),
        _ => None,
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum SwitchContentKind {
    Base,
    Update,
    Dlc,
}

/// Updates carry a title ID ending in `800` and DLC anything other than `000`. Files without a
/// title ID count as base games.
pub fn switch_content_kind(filename: &str) -> SwitchContentKind {
    static TITLE_ID: OnceLock<Regex> = OnceLock::new();
    let title_id = TITLE_ID.get_or_init(|| Regex::new("(?i)0100[0-9a-f]{12}").unwrap());
    let Some(found) = title_id.find(filename) else {
        return SwitchContentKind::Base;
    };
    match &found.as_str()[13..] {
        "000" => SwitchContentKind::Base,
        "800" => SwitchContentKind::Update,
        _ => SwitchContentKind::Dlc,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_registry_and_the_esde_table_cover_the_same_systems() {
        let mut from_table: Vec<_> = codes().collect();
        from_table.sort_unstable();
        let from_registry: Vec<_> = registry().keys().map(String::as_str).collect();
        assert_eq!(from_table, from_registry);
    }

    #[test]
    fn every_folder_alias_names_one_system() {
        let mut seen = BTreeMap::new();
        for system in registry().values() {
            for alias in &system.aliases {
                if let Some(other) = seen.insert(alias.clone(), &system.code) {
                    panic!("{alias} names both {other} and {}", system.code);
                }
            }
        }
    }

    #[test]
    fn folders_match_aliases_case_insensitively() {
        assert_eq!(system_for_folder("SNES"), Some("snes"));
        assert_eq!(system_for_folder("Super Famicom"), Some("snes"));
        assert_eq!(system_for_folder("ps2"), Some("ps2"));
        assert_eq!(system_for_folder("homework"), None);
    }

    #[test]
    fn classifies_by_folder_then_by_unique_extension() {
        assert_eq!(classify_rom_file("Tetris.GB", None), Some("gb"));
        assert_eq!(classify_rom_file("roms/Mario.sfc", None), Some("snes"));
        assert_eq!(classify_rom_file("Game.iso", None), None);
        assert_eq!(classify_rom_file("Game.iso", Some("ps2")), Some("ps2"));
        assert_eq!(classify_rom_file("Tetris.gb", Some("ps2")), Some("gb"));
        assert_eq!(classify_rom_file("readme.txt", Some("gb")), None);
        assert_eq!(classify_rom_file(".gb", None), None);
    }

    #[test]
    fn ra_console_ids_come_from_the_registry() {
        assert_eq!(get("nds").and_then(|s| s.ra_console_id), Some(18));
        assert_eq!(
            get(ARCADE).and_then(|s| s.ra_console_id),
            Some(RA_CONSOLE_ARCADE)
        );
        assert_eq!(get("ps2").and_then(|s| s.ra_console_id), None);
    }

    #[test]
    fn tells_switch_updates_and_dlc_from_base_games() {
        let kind = switch_content_kind;
        assert_eq!(
            kind("Zelda [0100ABCD12345000].nsp"),
            SwitchContentKind::Base
        );
        assert_eq!(
            kind("Zelda [0100abcd12345800].nsp"),
            SwitchContentKind::Update
        );
        assert_eq!(kind("Zelda [0100ABCD12345001].nsp"), SwitchContentKind::Dlc);
        assert_eq!(kind("Zelda.xci"), SwitchContentKind::Base);
    }
}
