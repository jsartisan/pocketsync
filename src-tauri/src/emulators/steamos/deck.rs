use std::collections::BTreeMap;
use std::path::Path;

use super::plan::{esde_steam_deck_package, plan_deck_setup, DeckSetupInput};
use super::steam_plan::{plan_steam_shortcuts, ArtKind, SteamGame, SteamShortcutsInput};
use super::{run_deck_setup, StepResult, SystemHost};
use crate::api::ApiResult;
use crate::emulators::launch::join;
use crate::library::Rom;
use crate::profiles::DeviceProfile;
use crate::systems;

const ESDE_RELEASE_URL: &str =
    "https://gitlab.com/es-de/emulationstation-de/-/raw/master/latest_release.json";
const STEAM_USERDATA: &str = ".local/share/Steam/userdata";

pub type DeckResult = ApiResult<Vec<StepResult>>;

/// Installs ES-DE and RetroArch on the Deck Pocketsync runs on, set up for the device's folder.
pub fn setup_steam_deck(mount: Option<&str>, systems: &[String], home_dir: &str) -> DeckResult {
    if !cfg!(target_os = "linux") {
        return ApiResult::fail(
            format!("Deck setup needs Linux, not {}", std::env::consts::OS),
            "Run Pocketsync on the Steam Deck itself to set it up.",
        );
    }
    let Some(root) = mount else {
        return ApiResult::fail("Device not found", "Device not found.");
    };
    let release = super::super::download(ESDE_RELEASE_URL)
        .and_then(|body| serde_json::from_slice(&body).map_err(|err| err.to_string()));
    let esde = match release.and_then(|release| esde_steam_deck_package(&release)) {
        Ok(esde) => esde,
        Err(message) => {
            return ApiResult::fail(message.clone(), format!("Setup couldn’t start: {message}"))
        }
    };
    let steps = plan_deck_setup(DeckSetupInput {
        home_dir,
        root,
        esde,
        systems,
    });
    ApiResult::ok(run_deck_setup(&steps, &mut SystemHost))
}

/// Each signed-in Steam account's config folder, `userdata/<numeric id>/config`.
pub fn steam_config_dirs(home_dir: &str) -> Vec<String> {
    let userdata = join(home_dir, STEAM_USERDATA);
    let Ok(entries) = std::fs::read_dir(&userdata) else {
        return Vec::new();
    };
    let mut dirs: Vec<String> = entries
        .flatten()
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|id| id != "0" && !id.is_empty() && id.chars().all(|c| c.is_ascii_digit()))
        .map(|id| join(&join(&userdata, &id), "config"))
        .collect();
    dirs.sort();
    dirs
}

fn is_steam_running() -> bool {
    std::process::Command::new("pgrep")
        .args(["-x", "steam"])
        .output()
        .is_ok_and(|output| output.status.success())
}

fn extname(name: &str) -> &str {
    match name.rfind('.') {
        Some(0) | None => "",
        Some(dot) => &name[dot..],
    }
}

/// The Steam art on disk for a ROM: `media/<es-de system>/steam/<kind>/<rom base name>.<png|jpg>`.
pub fn steam_art_paths(media_root: &str, rom: &Rom) -> BTreeMap<ArtKind, String> {
    let folder = systems::find(&rom.system).map_or(rom.system.as_str(), |s| s.esde_folder);
    let base = &rom.filename[..rom.filename.len() - extname(&rom.filename).len()];
    let mut found = BTreeMap::new();
    for kind in ArtKind::ALL {
        let dir = join(&join(&join(media_root, folder), "steam"), kind.folder());
        let file = [".png", ".jpg"]
            .iter()
            .map(|ext| join(&dir, &format!("{base}{ext}")))
            .find(|file| Path::new(file).exists());
        if let Some(file) = file {
            found.insert(kind, file);
        }
    }
    found
}

/// The library ROMs already synced to the device, at whichever name the sync gave them.
pub fn synced_games(
    root: &str,
    profile: &DeviceProfile,
    roms: &[Rom],
    media_root: &str,
) -> Vec<SteamGame> {
    let mut games = Vec::new();
    for rom in roms {
        let Some(mapping) = profile.system_mappings.get(&rom.system) else {
            continue;
        };
        let dir = join(&join(root, &profile.rom_base_path), &mapping.folder_name);
        let clean = format!("{}{}", rom.display_name, extname(&rom.filename));
        let found = [rom.filename.as_str(), clean.as_str()]
            .into_iter()
            .map(|name| join(&dir, name))
            .find(|path| Path::new(path).exists());
        if let Some(rom_path) = found {
            games.push(SteamGame {
                app_name: rom.display_name.clone(),
                system: rom.system.clone(),
                rom_path,
                art: steam_art_paths(media_root, rom),
            });
        }
    }
    games
}

pub struct SteamTarget<'a> {
    pub mount: &'a str,
    pub profile: &'a DeviceProfile,
    pub roms: &'a [Rom],
}

/// Adds each synced game to Steam as a shortcut that opens it in RetroArch, with its library art.
pub fn add_games_to_steam(
    target: Option<SteamTarget>,
    home_dir: &str,
    media_root: &str,
) -> DeckResult {
    if !cfg!(target_os = "linux") {
        return ApiResult::fail("Not Linux", "Run Pocketsync on the Steam Deck itself.");
    }
    let Some(target) = target else {
        return ApiResult::fail("Device not found", "Device not found.");
    };
    if is_steam_running() {
        return ApiResult::fail(
            "Steam is running",
            "Close Steam first (Steam menu, then Exit), because it overwrites its shortcuts when it quits.",
        );
    }
    let config_dirs = steam_config_dirs(home_dir);
    if config_dirs.is_empty() {
        return ApiResult::fail(
            "No Steam userdata",
            "Sign in to Steam on this Deck once, then try again.",
        );
    }
    let games = synced_games(target.mount, target.profile, target.roms, media_root);
    let steps = plan_steam_shortcuts(SteamShortcutsInput {
        home_dir,
        steam_config_dirs: &config_dirs,
        games: &games,
    });
    ApiResult::ok(run_deck_setup(&steps, &mut SystemHost))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_synced_roms_under_either_name_with_their_steam_art() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("SD");
        let media = dir.path().join("media");
        std::fs::create_dir_all(root.join("Roms/GB")).unwrap();
        std::fs::write(root.join("Roms/GB/Tetris (World).gb"), b"rom").unwrap();
        std::fs::create_dir_all(media.join("gb/steam/hero")).unwrap();
        std::fs::write(media.join("gb/steam/hero/tetris.jpg"), b"art").unwrap();

        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        conn.execute(
            "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath, filename, romFilename, size, md5, fileCrc32, verified)
             VALUES ('a', 1, 1, 'gb', 'Tetris (World)', 'World', '/x/tetris.gb', 'tetris.gb', 'tetris.gb', 3, 'a', '0', 0),
                    ('b', 1, 1, 'gb', 'Unsynced', 'World', '/x/u.gb', 'u.gb', 'u.gb', 3, 'b', '0', 0)",
            [],
        )
        .unwrap();
        let roms = crate::library::list_roms(&conn).unwrap();
        let profile = crate::profiles::built_in()
            .into_iter()
            .find(|profile| profile.id == "onion-os")
            .unwrap();

        let games = synced_games(
            &root.to_string_lossy(),
            &profile,
            &roms,
            &media.to_string_lossy(),
        );
        assert_eq!(games.len(), 1);
        assert!(games[0].rom_path.ends_with("/Roms/GB/Tetris (World).gb"));
        assert_eq!(
            games[0].art.get(&ArtKind::Hero).map(String::as_str),
            Some(media.join("gb/steam/hero/tetris.jpg").to_str().unwrap())
        );
    }

    #[test]
    fn lists_only_signed_in_steam_accounts() {
        let home = tempfile::tempdir().unwrap();
        for id in ["0", "42", "anonymous"] {
            std::fs::create_dir_all(home.path().join(STEAM_USERDATA).join(id)).unwrap();
        }
        let home = home.path().to_string_lossy();
        assert_eq!(
            steam_config_dirs(&home),
            [format!("{home}/{STEAM_USERDATA}/42/config")]
        );
    }
}
