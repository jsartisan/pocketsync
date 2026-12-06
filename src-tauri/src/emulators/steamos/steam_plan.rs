use std::collections::BTreeMap;

use super::plan::{SetupStep, StepAction};
use super::shortcuts::{merge_shortcuts, shortcut_app_id, SteamShortcut};
use crate::emulators::catalog::{emulator, player, Platform, Player, STEAMOS_CORES};
use crate::emulators::launch::{basename, dirname, expand_home, join};

/// Steam's library art, in the order the media folder lists it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum ArtKind {
    Grid,
    Capsule,
    Hero,
    Logo,
    Icon,
}

impl ArtKind {
    pub const ALL: [ArtKind; 5] = [
        ArtKind::Grid,
        ArtKind::Capsule,
        ArtKind::Hero,
        ArtKind::Logo,
        ArtKind::Icon,
    ];

    pub fn folder(self) -> &'static str {
        match self {
            ArtKind::Grid => "grid",
            ArtKind::Capsule => "capsule",
            ArtKind::Hero => "hero",
            ArtKind::Logo => "logo",
            ArtKind::Icon => "icon",
        }
    }

    /// A shortcut's art in `userdata/<id>/config/grid/` is named `<appid><suffix>`.
    fn grid_suffix(self) -> &'static str {
        match self {
            ArtKind::Grid => "p",
            ArtKind::Capsule => "",
            ArtKind::Hero => "_hero",
            ArtKind::Logo => "_logo",
            ArtKind::Icon => "_icon",
        }
    }
}

#[derive(Debug, Clone)]
pub struct SteamGame {
    pub app_name: String,
    pub system: String,
    /// The ROM on the Deck, where RetroArch opens it.
    pub rom_path: String,
    pub art: BTreeMap<ArtKind, String>,
}

pub struct SteamShortcutsInput<'a> {
    pub home_dir: &'a str,
    /// Each signed-in Steam account's `userdata/<id>/config` folder.
    pub steam_config_dirs: &'a [String],
    pub games: &'a [SteamGame],
}

fn quote(value: &str) -> String {
    format!("\"{value}\"")
}

fn extname(path: &str) -> &str {
    let base = basename(path);
    match base.rfind('.') {
        Some(0) | None => "",
        Some(dot) => &base[dot..],
    }
}

/// The Flatpak arguments that open `rom_path` in the system's emulator, RetroArch straight into its core.
fn launch_options(player: Player, rom_path: &str, cores_dir: &str) -> Option<String> {
    let app_id = &emulator(player.emulator()).linux.as_ref()?.flatpak;
    Some(match player {
        Player::Libretro { core } => format!(
            "run {app_id} -L {} {}",
            quote(&join(cores_dir, &format!("{core}_libretro.so"))),
            quote(rom_path)
        ),
        Player::Standalone(_) => format!("run {app_id} {}", quote(rom_path)),
    })
}

/// One shortcut per game that has an emulator, launching it straight into the game.
pub fn plan_steam_shortcuts(input: SteamShortcutsInput) -> Vec<SetupStep> {
    let cores_dir = expand_home(STEAMOS_CORES.dir, input.home_dir);

    let entries: Vec<(&SteamGame, SteamShortcut)> = input
        .games
        .iter()
        .filter_map(|game| {
            let launch_options = launch_options(
                player(Platform::Linux, &game.system)?,
                &game.rom_path,
                &cores_dir,
            )?;
            Some((
                game,
                SteamShortcut {
                    app_name: game.app_name.clone(),
                    exe: quote("flatpak"),
                    start_dir: quote(input.home_dir),
                    launch_options,
                    icon: None,
                },
            ))
        })
        .collect();

    let mut steps = Vec::new();
    for config_dir in input.steam_config_dirs {
        let grid_dir = join(config_dir, "grid");
        let art_name = |shortcut: &SteamShortcut, kind: ArtKind, from: &str| {
            let id = shortcut_app_id(&shortcut.exe, &shortcut.app_name);
            join(
                &grid_dir,
                &format!("{id}{}{}", kind.grid_suffix(), extname(from)),
            )
        };
        let with_icons: Vec<SteamShortcut> = entries
            .iter()
            .map(|(game, shortcut)| SteamShortcut {
                icon: game
                    .art
                    .get(&ArtKind::Icon)
                    .map(|icon| art_name(shortcut, ArtKind::Icon, icon)),
                ..shortcut.clone()
            })
            .collect();
        let count = entries.len();
        steps.push(SetupStep {
            label: format!(
                "Add {count} {} to Steam account {}",
                if count == 1 { "game" } else { "games" },
                basename(dirname(config_dir))
            ),
            action: StepAction::EditBytes {
                file: join(config_dir, "shortcuts.vdf"),
                apply: Box::new(move |current| merge_shortcuts(current, &with_icons)),
            },
        });
        for (game, shortcut) in &entries {
            if game.art.is_empty() {
                continue;
            }
            steps.push(SetupStep {
                label: format!("Add Steam art for {}", game.app_name),
                action: StepAction::Copy {
                    files: game
                        .art
                        .iter()
                        .map(|(kind, from)| (from.clone(), art_name(shortcut, *kind, from)))
                        .collect(),
                },
            });
        }
    }
    steps
}

#[cfg(test)]
mod tests {
    use super::super::vdf::{self, VdfValue};
    use super::*;

    #[test]
    fn launches_retroarch_cores_and_standalone_ppsspp_and_copies_art_under_the_shortcut_id() {
        let games = [
            SteamGame {
                app_name: "Super Metroid".into(),
                system: "snes".into(),
                rom_path: "/home/deck/Emulation/roms/snes/Super Metroid.sfc".into(),
                art: BTreeMap::from([(
                    ArtKind::Grid,
                    "/lib/media/snes/steam/grid/Super Metroid.jpg".to_string(),
                )]),
            },
            SteamGame {
                app_name: "Patapon".into(),
                system: "psp".into(),
                rom_path: "/home/deck/Emulation/roms/psp/Patapon.iso".into(),
                art: BTreeMap::new(),
            },
            SteamGame {
                app_name: "Unplayable".into(),
                system: "switch".into(),
                rom_path: "/x.nsp".into(),
                art: BTreeMap::new(),
            },
        ];
        let steps = plan_steam_shortcuts(SteamShortcutsInput {
            home_dir: "/home/deck",
            steam_config_dirs: &["/home/deck/.local/share/Steam/userdata/42/config".into()],
            games: &games,
        });

        let edit = steps
            .iter()
            .find_map(|step| match &step.action {
                StepAction::EditBytes { apply, .. } => Some((step, apply)),
                _ => None,
            })
            .expect("a shortcuts.vdf edit");
        assert_eq!(edit.0.label, "Add 2 games to Steam account 42");
        let parsed = vdf::parse(&(edit.1)(None).unwrap()).unwrap();
        let Some(VdfValue::Map(shortcuts)) = vdf::get(&parsed, "shortcuts") else {
            panic!("no shortcuts");
        };
        let VdfValue::Map(entry) = &shortcuts[0].1 else {
            panic!("entry is not a map");
        };
        assert_eq!(
            vdf::get(entry, "LaunchOptions"),
            Some(&VdfValue::Str("run org.libretro.RetroArch -L \"/home/deck/.var/app/org.libretro.RetroArch/config/retroarch/cores/snes9x_libretro.so\" \"/home/deck/Emulation/roms/snes/Super Metroid.sfc\"".into()))
        );
        let VdfValue::Map(psp) = &shortcuts[1].1 else {
            panic!("entry is not a map");
        };
        assert_eq!(
            vdf::get(psp, "LaunchOptions"),
            Some(&VdfValue::Str(
                "run org.ppsspp.PPSSPP \"/home/deck/Emulation/roms/psp/Patapon.iso\"".into()
            ))
        );

        let copy = steps
            .iter()
            .find_map(|step| match &step.action {
                StepAction::Copy { files } => Some(files),
                _ => None,
            })
            .expect("an art copy");
        let id = shortcut_app_id("\"flatpak\"", "Super Metroid");
        assert_eq!(
            copy,
            &[(
                "/lib/media/snes/steam/grid/Super Metroid.jpg".to_string(),
                format!("/home/deck/.local/share/Steam/userdata/42/config/grid/{id}p.jpg")
            )]
        );
    }

    /// `tests/fixtures/shortcuts.vdf` was written by the Electron build's TypeScript writer, which
    /// is gone. The fixture is frozen, and the Rust writer must keep matching it byte for byte.
    #[test]
    fn writes_the_same_shortcuts_vdf_bytes_as_the_fixture() {
        let existing = vdf::serialize(&vec![(
            "shortcuts".into(),
            VdfValue::Map(vec![(
                "0".into(),
                VdfValue::Map(vec![
                    ("appid".into(), VdfValue::Int(-123_456_789)),
                    ("AppName".into(), VdfValue::Str("Firefox".into())),
                    ("Exe".into(), VdfValue::Str("\"/usr/bin/firefox\"".into())),
                    (
                        "tags".into(),
                        VdfValue::Map(vec![("0".into(), VdfValue::Str("Browsers".into()))]),
                    ),
                ]),
            )]),
        )]);
        let games = [
            SteamGame {
                app_name: "Super Metroid".into(),
                system: "snes".into(),
                rom_path: "/run/media/deck/SD/Roms/SFC/Super Metroid.sfc".into(),
                art: BTreeMap::from([(
                    ArtKind::Grid,
                    "/lib/media/snes/steam/grid/Super Metroid.jpg".to_string(),
                )]),
            },
            SteamGame {
                app_name: "Pokémon Émeraude".into(),
                system: "gba".into(),
                rom_path: "/run/media/deck/SD/Roms/GBA/Pokémon Émeraude.gba".into(),
                art: BTreeMap::from([(
                    ArtKind::Icon,
                    "/lib/media/gba/steam/icon/Pokémon Émeraude.png".to_string(),
                )]),
            },
        ];
        let steps = plan_steam_shortcuts(SteamShortcutsInput {
            home_dir: "/home/deck",
            steam_config_dirs: &["/home/deck/.local/share/Steam/userdata/42/config".into()],
            games: &games,
        });
        let StepAction::EditBytes { apply, .. } = &steps[0].action else {
            panic!("expected the shortcuts.vdf edit first");
        };
        let written = apply(Some(&existing)).unwrap();
        assert_eq!(
            written,
            include_bytes!("../../../tests/fixtures/shortcuts.vdf")
        );
    }
}
