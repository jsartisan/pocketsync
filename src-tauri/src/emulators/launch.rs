use super::catalog::{
    emulator, player, EmulatorId, Platform, Player, AZAHAR_MACOS_INI, DUCKSTATION_MACOS_INI,
    MACOS_CORES, PCSX2_MACOS_INI, PPSSPP_BUNDLE_ID,
};
use crate::systems;

/// Joins with `/`, as every host that launches games (macOS, SteamOS) spells paths.
pub fn join(base: &str, part: &str) -> String {
    format!(
        "{}/{}",
        base.trim_end_matches('/'),
        part.trim_start_matches('/')
    )
}

pub fn dirname(path: &str) -> &str {
    path.rsplit_once('/')
        .map_or(".", |(dir, _)| if dir.is_empty() { "/" } else { dir })
}

pub fn basename(path: &str) -> &str {
    path.trim_end_matches('/')
        .rsplit('/')
        .next()
        .unwrap_or(path)
}

pub fn expand_home(target: &str, home_dir: &str) -> String {
    match target.strip_prefix("~/") {
        Some(rest) => format!("{home_dir}/{rest}"),
        None => target.to_string(),
    }
}

/// Where everything lives inside the library's Emulation folder, the `libraryPath` setting.
pub struct LibraryLayout {
    root: String,
}

impl LibraryLayout {
    pub fn new(root: &str) -> Self {
        Self {
            root: root.to_string(),
        }
    }

    pub fn bios(&self) -> String {
        join(&self.root, "bios")
    }

    pub fn saves(&self, emulator: EmulatorId, system: &str) -> String {
        join(&join(&join(&self.root, "saves"), emulator.as_str()), system)
    }

    pub fn states(&self, emulator: EmulatorId, system: &str) -> String {
        join(
            &join(&join(&self.root, "states"), emulator.as_str()),
            system,
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CpuArch {
    Arm64,
    X64,
}

/// Machine facts the command depends on, kept out so building it stays pure.
pub struct LaunchPaths {
    pub home_dir: String,
    pub arch: CpuArch,
    /// The emulator's app bundle found on disk, or `None` when it isn't installed.
    pub app_path: Option<String>,
    /// Pocketsync's own folder for per-launch emulator config.
    pub config_dir: String,
}

#[derive(Debug, PartialEq)]
pub struct Core {
    pub file: String,
    pub download_url: String,
}

/// One thing that must be true before the emulator starts. Each converges when run again.
#[derive(Debug, PartialEq)]
pub enum PreLaunch {
    /// Download the libretro core unless it is on disk.
    EnsureCore(Core),
    CreateDir(String),
    WriteFile {
        path: String,
        contents: String,
    },
    Run {
        command: String,
        args: Vec<String>,
    },
    /// Set these `(section, key, value)` entries in an INI file, keeping every other line.
    SetIniValues {
        path: String,
        values: Vec<(String, String, String)>,
    },
}

#[derive(Debug, PartialEq)]
pub struct LaunchCommand {
    pub emulator: EmulatorId,
    pub command: String,
    pub args: Vec<String>,
    /// Run in order before spawning `command`.
    pub prepare: Vec<PreLaunch>,
}

#[derive(Debug, PartialEq)]
pub enum LaunchError {
    UnsupportedHost(EmulatorId),
    UnsupportedSystem(String),
    EmulatorNotInstalled(EmulatorId),
}

impl LaunchError {
    pub fn kind(&self) -> &'static str {
        match self {
            LaunchError::UnsupportedHost(_) => "unsupported-host",
            LaunchError::UnsupportedSystem(_) => "unsupported-system",
            LaunchError::EmulatorNotInstalled(_) => "emulator-not-installed",
        }
    }

    pub fn message(&self) -> String {
        match self {
            LaunchError::UnsupportedSystem(system) => {
                format!("No emulator for {} yet.", systems::display_name(system))
            }
            LaunchError::UnsupportedHost(id) => {
                format!("{} can't run on this computer yet.", emulator(*id).name)
            }
            LaunchError::EmulatorNotInstalled(id) => {
                format!("{} isn't installed.", emulator(*id).name)
            }
        }
    }
}

/// The emulator that plays `system`, or the error that says there is none.
pub fn player_for(system: &str) -> Result<Player, LaunchError> {
    player(Platform::Macos, system)
        .ok_or_else(|| LaunchError::UnsupportedSystem(system.to_string()))
}

/// The macOS command that opens `rom_path` in the system's emulator with the library's save folders.
pub fn build_launch_command(
    player: Player,
    system: &str,
    rom_path: &str,
    layout: &LibraryLayout,
    paths: &LaunchPaths,
) -> Result<LaunchCommand, LaunchError> {
    let id = player.emulator();
    let spec = emulator(id)
        .macos
        .as_ref()
        .ok_or(LaunchError::UnsupportedHost(id))?;
    let app_path = paths
        .app_path
        .as_deref()
        .ok_or(LaunchError::EmulatorNotInstalled(id))?;
    let command = join(app_path, &spec.binary);
    let saves = layout.saves(id, system);
    let rom = rom_path.to_string();

    Ok(match player {
        Player::Libretro { core } => {
            let states = layout.states(id, system);
            let core_file = join(
                &expand_home(MACOS_CORES.dir, &paths.home_dir),
                &format!("{core}_libretro.dylib"),
            );
            let download = match paths.arch {
                CpuArch::Arm64 => MACOS_CORES.download_arm64,
                CpuArch::X64 => MACOS_CORES.download_x64,
            };
            // One file per system, so a second launch can't rewrite the first one's save folders before RetroArch reads them.
            let config_file = join(&paths.config_dir, &format!("retroarch-{system}.cfg"));
            let config = [
                ("system_directory", layout.bios()),
                ("savefile_directory", saves.clone()),
                ("savestate_directory", states.clone()),
                ("sort_savefiles_enable", "false".into()),
                ("sort_savestates_enable", "false".into()),
            ];
            LaunchCommand {
                emulator: id,
                command,
                args: vec![
                    "-L".into(),
                    core_file.clone(),
                    "--appendconfig".into(),
                    config_file.clone(),
                    rom,
                ],
                prepare: vec![
                    PreLaunch::EnsureCore(Core {
                        file: core_file,
                        download_url: download.replace("{core}", core),
                    }),
                    PreLaunch::WriteFile {
                        path: config_file,
                        contents: serialize_retroarch_config(&config),
                    },
                    PreLaunch::CreateDir(saves),
                    PreLaunch::CreateDir(states),
                ],
            }
        }
        // PPSSPP keeps saves (PSP/SAVEDATA), states (PSP/PPSSPP_STATE) and its config (PSP/SYSTEM)
        // in one memory stick folder, and on macOS reads its location only from this user default.
        Player::Standalone(EmulatorId::Ppsspp) => LaunchCommand {
            emulator: id,
            command,
            args: vec![rom],
            prepare: vec![
                PreLaunch::CreateDir(saves.clone()),
                PreLaunch::Run {
                    command: "/usr/bin/defaults".into(),
                    args: vec![
                        "write".into(),
                        PPSSPP_BUNDLE_ID.into(),
                        "UserPreferredMemoryStickDirectoryPath".into(),
                        "-string".into(),
                        saves,
                    ],
                },
            ],
        },
        // PCSX2 reads its folders from PCSX2.ini and finds the BIOS by scanning the BIOS folder.
        // `-batch` quits PCSX2 when the game closes, so a local copy's saves sync right after.
        Player::Standalone(EmulatorId::Pcsx2) => {
            let states = layout.states(id, system);
            LaunchCommand {
                emulator: id,
                command,
                args: vec!["-batch".into(), "--".into(), rom],
                prepare: vec![
                    PreLaunch::CreateDir(saves.clone()),
                    PreLaunch::CreateDir(states.clone()),
                    PreLaunch::SetIniValues {
                        path: expand_home(PCSX2_MACOS_INI, &paths.home_dir),
                        values: vec![
                            ini_entry("UI", "SetupWizardIncomplete", "false".into()),
                            ini_entry("Folders", "Bios", layout.bios()),
                            ini_entry("Folders", "MemoryCards", saves),
                            ini_entry("Folders", "Savestates", states),
                        ],
                    },
                ],
            }
        }
        // DuckStation reads its folders from settings.ini and scans the BIOS folder for a PS1 BIOS.
        // `-batch` quits it when the game closes, so a local copy's saves sync right after.
        Player::Standalone(EmulatorId::Duckstation) => {
            let states = layout.states(id, system);
            LaunchCommand {
                emulator: id,
                command,
                args: vec!["-batch".into(), "--".into(), rom],
                prepare: vec![
                    PreLaunch::CreateDir(saves.clone()),
                    PreLaunch::CreateDir(states.clone()),
                    PreLaunch::SetIniValues {
                        path: expand_home(DUCKSTATION_MACOS_INI, &paths.home_dir),
                        values: vec![
                            ini_entry("Main", "SetupWizardIncomplete", "false".into()),
                            ini_entry("BIOS", "SearchDirectory", layout.bios()),
                            ini_entry("MemoryCards", "Directory", saves),
                            ini_entry("Folders", "SaveStates", states),
                        ],
                    },
                ],
            }
        }
        // Dolphin takes `-C` overrides for this run only, so its own config stays untouched.
        // GameCube saves go in a memory card folder, Wii saves in the NAND.
        Player::Standalone(EmulatorId::Dolphin) => {
            let save_setting = match system {
                "wii" => format!("Dolphin.General.NANDRootPath={saves}"),
                _ => format!("Dolphin.Core.GCIFolderAPath={}", join(&saves, "CardA")),
            };
            LaunchCommand {
                emulator: id,
                command,
                args: vec!["-b".into(), "-C".into(), save_setting, "-e".into(), rom],
                prepare: vec![PreLaunch::CreateDir(saves)],
            }
        }
        // Azahar has no folder flags. Its custom storage setting moves the SD card, which holds
        // the game saves, and the NAND into the library.
        Player::Standalone(EmulatorId::Azahar) => LaunchCommand {
            emulator: id,
            command,
            args: vec![rom],
            prepare: vec![
                PreLaunch::CreateDir(saves.clone()),
                PreLaunch::SetIniValues {
                    path: expand_home(AZAHAR_MACOS_INI, &paths.home_dir),
                    values: vec![
                        ini_entry("Data%20Storage", "use_custom_storage", "true".into()),
                        ini_entry(
                            "Data%20Storage",
                            "use_custom_storage\\default",
                            "false".into(),
                        ),
                        ini_entry("Data%20Storage", "sdmc_directory", join(&saves, "sdmc/")),
                        ini_entry("Data%20Storage", "nand_directory", join(&saves, "nand/")),
                    ],
                },
            ],
        },
        // Eden and Cemu open the game given after `-g`. Both keep saves in their own data folders.
        Player::Standalone(EmulatorId::Eden | EmulatorId::Cemu) => LaunchCommand {
            emulator: id,
            command,
            args: vec!["-g".into(), rom],
            prepare: vec![],
        },
        Player::Standalone(other) => return Err(LaunchError::UnsupportedHost(other)),
    })
}

fn ini_entry(section: &str, key: &str, value: String) -> (String, String, String) {
    (section.to_string(), key.to_string(), value)
}

/// `contents` with each `(section, key, value)` set: replaced where the key exists, added at the
/// end of its section otherwise, and the section added when missing.
pub fn set_ini_values(contents: &str, values: &[(String, String, String)]) -> String {
    let mut lines: Vec<String> = contents.lines().map(str::to_string).collect();
    for (section, key, value) in values {
        let entry = format!("{key} = {value}");
        let header = format!("[{section}]");
        let Some(start) = lines.iter().position(|line| line.trim() == header) else {
            if lines.last().is_some_and(|line| !line.trim().is_empty()) {
                lines.push(String::new());
            }
            lines.push(header);
            lines.push(entry);
            continue;
        };
        let end = lines[start + 1..]
            .iter()
            .position(|line| line.trim_start().starts_with('['))
            .map_or(lines.len(), |offset| start + 1 + offset);
        let existing = (start + 1..end).find(|&index| {
            lines[index]
                .split_once('=')
                .is_some_and(|(name, _)| name.trim() == key)
        });
        match existing {
            Some(index) => lines[index] = entry,
            None => {
                let last_entry = (start + 1..end)
                    .rev()
                    .find(|&index| !lines[index].trim().is_empty())
                    .unwrap_or(start);
                lines.insert(last_entry + 1, entry);
            }
        }
    }
    let mut out = lines.join("\n");
    out.push('\n');
    out
}

/// RetroArch's config syntax: one `key = "value"` per line.
pub fn serialize_retroarch_config(config: &[(&str, String)]) -> String {
    config
        .iter()
        .map(|(key, value)| format!("{key} = \"{value}\"\n"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const CONFIG_DIR: &str = "/Users/pawan/Library/Application Support/Pocketsync/emulators";

    fn layout() -> LibraryLayout {
        LibraryLayout::new("/Volumes/SSD/Emulation")
    }

    fn paths() -> LaunchPaths {
        LaunchPaths {
            home_dir: "/Users/pawan".into(),
            arch: CpuArch::Arm64,
            app_path: Some("/Applications/RetroArch.app".into()),
            config_dir: CONFIG_DIR.into(),
        }
    }

    fn ppsspp_paths() -> LaunchPaths {
        LaunchPaths {
            app_path: Some("/Applications/PPSSPPSDL.app".into()),
            ..paths()
        }
    }

    fn build(system: &str, rom: &str, paths: &LaunchPaths) -> Result<LaunchCommand, LaunchError> {
        build_launch_command(player_for(system)?, system, rom, &layout(), paths)
    }

    #[test]
    fn places_bios_saves_and_states_under_the_emulation_folder() {
        let layout = layout();
        assert_eq!(layout.bios(), "/Volumes/SSD/Emulation/bios");
        assert_eq!(
            layout.saves(EmulatorId::Retroarch, "gba"),
            "/Volumes/SSD/Emulation/saves/retroarch/gba"
        );
        assert_eq!(
            layout.states(EmulatorId::Retroarch, "gba"),
            "/Volumes/SSD/Emulation/states/retroarch/gba"
        );
    }

    #[test]
    fn launches_a_snes_rom_in_retroarch_with_snes9x_and_library_save_folders() {
        let rom = "/Volumes/SSD/Emulation/roms/snes/Super Metroid.sfc";
        let launch = build("snes", rom, &paths()).unwrap();
        let core_file =
            "/Users/pawan/Library/Application Support/RetroArch/cores/snes9x_libretro.dylib";
        let config_file = format!("{CONFIG_DIR}/retroarch-snes.cfg");
        assert_eq!(launch.emulator, EmulatorId::Retroarch);
        assert_eq!(
            launch.command,
            "/Applications/RetroArch.app/Contents/MacOS/RetroArch"
        );
        assert_eq!(
            launch.args,
            ["-L", core_file, "--appendconfig", &config_file, rom]
        );
        assert_eq!(
            launch.prepare,
            [
                PreLaunch::EnsureCore(Core {
                    file: core_file.into(),
                    download_url:
                        "https://buildbot.libretro.com/nightly/apple/osx/arm64/latest/snes9x_libretro.dylib.zip"
                            .into(),
                }),
                PreLaunch::WriteFile {
                    path: config_file,
                    contents: [
                        "system_directory = \"/Volumes/SSD/Emulation/bios\"\n",
                        "savefile_directory = \"/Volumes/SSD/Emulation/saves/retroarch/snes\"\n",
                        "savestate_directory = \"/Volumes/SSD/Emulation/states/retroarch/snes\"\n",
                        "sort_savefiles_enable = \"false\"\n",
                        "sort_savestates_enable = \"false\"\n",
                    ]
                    .concat(),
                },
                PreLaunch::CreateDir("/Volumes/SSD/Emulation/saves/retroarch/snes".into()),
                PreLaunch::CreateDir("/Volumes/SSD/Emulation/states/retroarch/snes".into()),
            ]
        );
    }

    #[test]
    fn launches_a_psp_iso_in_standalone_ppsspp_with_its_memory_stick_in_the_library() {
        let rom = "/Volumes/SSD/Emulation/roms/psp/Patapon.iso";
        let launch = build("psp", rom, &ppsspp_paths()).unwrap();
        let memstick = "/Volumes/SSD/Emulation/saves/ppsspp/psp";
        assert_eq!(
            launch,
            LaunchCommand {
                emulator: EmulatorId::Ppsspp,
                command: "/Applications/PPSSPPSDL.app/Contents/MacOS/PPSSPPSDL".into(),
                args: vec![rom.into()],
                prepare: vec![
                    PreLaunch::CreateDir(memstick.into()),
                    PreLaunch::Run {
                        command: "/usr/bin/defaults".into(),
                        args: [
                            "write",
                            "org.ppsspp.ppsspp",
                            "UserPreferredMemoryStickDirectoryPath",
                            "-string",
                            memstick,
                        ]
                        .map(String::from)
                        .to_vec(),
                    },
                ],
            }
        );
    }

    #[test]
    fn runs_retroarch_from_wherever_it_is_installed() {
        let app = "/Users/pawan/Applications/RetroArch.app";
        let paths = LaunchPaths {
            app_path: Some(app.into()),
            ..paths()
        };
        let launch = build("gba", "/roms/a.gba", &paths).unwrap();
        assert_eq!(launch.command, format!("{app}/Contents/MacOS/RetroArch"));
    }

    #[test]
    fn names_the_missing_emulator_when_it_is_not_installed() {
        let paths = LaunchPaths {
            app_path: None,
            ..paths()
        };
        let error = build("gba", "/roms/a.gba", &paths).unwrap_err();
        assert_eq!(
            error,
            LaunchError::EmulatorNotInstalled(EmulatorId::Retroarch)
        );
        assert_eq!(error.kind(), "emulator-not-installed");
        assert_eq!(error.message(), "RetroArch isn't installed.");

        let error = build("psp", "/roms/a.iso", &paths).unwrap_err();
        assert_eq!(error, LaunchError::EmulatorNotInstalled(EmulatorId::Ppsspp));
        assert_eq!(error.message(), "PPSSPP isn't installed.");
    }

    #[test]
    fn downloads_the_x86_64_build_of_the_core_on_intel_macs() {
        let paths = LaunchPaths {
            arch: CpuArch::X64,
            ..paths()
        };
        let launch = build("gba", "/roms/a.gba", &paths).unwrap();
        let PreLaunch::EnsureCore(core) = &launch.prepare[0] else {
            panic!("expected the core download first");
        };
        assert_eq!(
            core.download_url,
            "https://buildbot.libretro.com/nightly/apple/osx/x86_64/latest/mgba_libretro.dylib.zip"
        );
    }

    #[test]
    fn returns_a_typed_error_for_a_system_with_no_emulator() {
        let error = build("3do", "/roms/a.iso", &paths()).unwrap_err();
        assert_eq!(error, LaunchError::UnsupportedSystem("3do".into()));
        assert_eq!(error.message(), "No emulator for 3do yet.");
    }

    #[test]
    fn writes_one_quoted_key_per_line() {
        assert_eq!(
            serialize_retroarch_config(&[("system_directory", "/a/b".into())]),
            "system_directory = \"/a/b\"\n"
        );
    }

    #[test]
    fn path_helpers_match_node_posix_paths() {
        assert_eq!(
            expand_home("~/Applications/RetroArch.app", "/Users/p"),
            "/Users/p/Applications/RetroArch.app"
        );
        assert_eq!(
            expand_home("/Applications/RetroArch.app", "/Users/p"),
            "/Applications/RetroArch.app"
        );
        assert_eq!(dirname("/home/deck/x/config"), "/home/deck/x");
        assert_eq!(basename("/home/deck/42"), "42");
    }

    fn installed(app: &str) -> LaunchPaths {
        LaunchPaths {
            app_path: Some(format!("/Applications/{app}")),
            ..paths()
        }
    }

    #[test]
    fn launches_a_ps1_game_in_duckstation_with_library_bios_memory_cards_and_states() {
        let rom = "/Volumes/SSD/Emulation/roms/psx/Crash.chd";
        let launch = build("psx", rom, &installed("DuckStation.app")).unwrap();
        assert_eq!(
            launch.command,
            "/Applications/DuckStation.app/Contents/MacOS/DuckStation"
        );
        assert_eq!(launch.args, ["-batch", "--", rom]);
        let Some(PreLaunch::SetIniValues { path, values }) = launch.prepare.last() else {
            panic!("DuckStation needs its settings written");
        };
        assert_eq!(
            path,
            "/Users/pawan/Library/Application Support/DuckStation/settings.ini"
        );
        let value = |key: &str| {
            values
                .iter()
                .find(|(_, name, _)| name == key)
                .map(|(_, _, value)| value.as_str())
        };
        assert_eq!(
            value("SearchDirectory"),
            Some("/Volumes/SSD/Emulation/bios")
        );
        assert_eq!(
            value("Directory"),
            Some("/Volumes/SSD/Emulation/saves/duckstation/psx")
        );
        assert_eq!(
            value("SaveStates"),
            Some("/Volumes/SSD/Emulation/states/duckstation/psx")
        );
        assert_eq!(value("SetupWizardIncomplete"), Some("false"));
    }

    #[test]
    fn launches_gamecube_and_wii_games_in_dolphin_with_saves_in_the_library() {
        let paths = installed("Dolphin.app");
        let gc = build("gc", "/roms/gc/Melee.rvz", &paths).unwrap();
        assert_eq!(
            gc.command,
            "/Applications/Dolphin.app/Contents/MacOS/Dolphin"
        );
        assert_eq!(
            gc.args,
            [
                "-b",
                "-C",
                "Dolphin.Core.GCIFolderAPath=/Volumes/SSD/Emulation/saves/dolphin/gc/CardA",
                "-e",
                "/roms/gc/Melee.rvz"
            ]
        );
        let wii = build("wii", "/roms/wii/Mario.rvz", &paths).unwrap();
        assert_eq!(
            wii.args[2],
            "Dolphin.General.NANDRootPath=/Volumes/SSD/Emulation/saves/dolphin/wii"
        );
    }

    #[test]
    fn launches_a_3ds_game_in_azahar_with_its_sd_card_and_nand_in_the_library() {
        let launch = build("n3ds", "/roms/n3ds/Zelda.3ds", &installed("Azahar.app")).unwrap();
        assert_eq!(
            launch.command,
            "/Applications/Azahar.app/Contents/MacOS/azahar"
        );
        assert_eq!(launch.args, ["/roms/n3ds/Zelda.3ds"]);
        let Some(PreLaunch::SetIniValues { path, values }) = launch.prepare.last() else {
            panic!("Azahar needs its storage settings written");
        };
        assert_eq!(
            path,
            "/Users/pawan/Library/Application Support/Azahar/config/qt-config.ini"
        );
        assert!(values.contains(&(
            "Data%20Storage".into(),
            "sdmc_directory".into(),
            "/Volumes/SSD/Emulation/saves/azahar/n3ds/sdmc/".into()
        )));
    }

    #[test]
    fn launches_switch_games_in_eden_and_wii_u_games_in_cemu() {
        let eden = build("switch", "/roms/switch/Zelda.nsp", &installed("eden.app")).unwrap();
        assert_eq!(eden.command, "/Applications/eden.app/Contents/MacOS/eden");
        assert_eq!(eden.args, ["-g", "/roms/switch/Zelda.nsp"]);
        let cemu = build("wiiu", "/roms/wiiu/Zelda.wux", &installed("Cemu.app")).unwrap();
        assert_eq!(cemu.command, "/Applications/Cemu.app/Contents/MacOS/Cemu");
        assert_eq!(cemu.args, ["-g", "/roms/wiiu/Zelda.wux"]);
    }

    #[test]
    fn launches_a_ps2_game_in_pcsx2_with_library_bios_memory_cards_and_states() {
        let rom = "/Volumes/SSD/Emulation/roms/ps2/Okami.chd";
        let pcsx2 = LaunchPaths {
            app_path: Some("/Applications/PCSX2.app".into()),
            ..paths()
        };
        let launch = build("ps2", rom, &pcsx2).unwrap();
        let entry = |section: &str, key: &str, value: &str| {
            (section.to_string(), key.to_string(), value.to_string())
        };
        assert_eq!(
            launch,
            LaunchCommand {
                emulator: EmulatorId::Pcsx2,
                command: "/Applications/PCSX2.app/Contents/MacOS/PCSX2".into(),
                args: vec!["-batch".into(), "--".into(), rom.into()],
                prepare: vec![
                    PreLaunch::CreateDir("/Volumes/SSD/Emulation/saves/pcsx2/ps2".into()),
                    PreLaunch::CreateDir("/Volumes/SSD/Emulation/states/pcsx2/ps2".into()),
                    PreLaunch::SetIniValues {
                        path: "/Users/pawan/Library/Application Support/PCSX2/inis/PCSX2.ini"
                            .into(),
                        values: vec![
                            entry("UI", "SetupWizardIncomplete", "false"),
                            entry("Folders", "Bios", "/Volumes/SSD/Emulation/bios"),
                            entry(
                                "Folders",
                                "MemoryCards",
                                "/Volumes/SSD/Emulation/saves/pcsx2/ps2"
                            ),
                            entry(
                                "Folders",
                                "Savestates",
                                "/Volumes/SSD/Emulation/states/pcsx2/ps2"
                            ),
                        ],
                    },
                ],
            }
        );
    }

    #[test]
    fn a_missing_pcsx2_is_reported_by_name() {
        let pcsx2 = LaunchPaths {
            app_path: None,
            ..paths()
        };
        assert_eq!(
            build("ps2", "/x/Okami.chd", &pcsx2),
            Err(LaunchError::EmulatorNotInstalled(EmulatorId::Pcsx2))
        );
    }

    #[test]
    fn sets_ini_values_in_place_keeping_every_other_line() {
        let entry = |section: &str, key: &str, value: &str| {
            (section.to_string(), key.to_string(), value.to_string())
        };
        let before = "[UI]\nTheme = darkfusion\nSetupWizardIncomplete = true\n\n[Folders]\nBios = bios\nCheats = cheats\n\n[EmuCore]\nSpeedhacks = true\n";
        let after = set_ini_values(
            before,
            &[
                entry("UI", "SetupWizardIncomplete", "false"),
                entry("Folders", "Bios", "/SSD/bios"),
                entry("Folders", "MemoryCards", "/SSD/saves"),
                entry("Pad1", "Type", "DualShock2"),
            ],
        );
        assert_eq!(
            after,
            "[UI]\nTheme = darkfusion\nSetupWizardIncomplete = false\n\n[Folders]\nBios = /SSD/bios\nCheats = cheats\nMemoryCards = /SSD/saves\n\n[EmuCore]\nSpeedhacks = true\n\n[Pad1]\nType = DualShock2\n"
        );
        assert_eq!(
            set_ini_values("", &[entry("UI", "SetupWizardIncomplete", "false")]),
            "[UI]\nSetupWizardIncomplete = false\n"
        );
    }
}
