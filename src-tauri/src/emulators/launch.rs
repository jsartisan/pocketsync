use super::catalog::{EmulatorDef, EmulatorId};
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

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum CpuArch {
    Arm64,
    X64,
}

/// Machine facts the command depends on, kept out so building it stays pure.
pub struct LaunchPaths {
    pub home_dir: String,
    pub arch: CpuArch,
    /// The app bundle found on disk, or `None` when the emulator isn't installed.
    pub app_path: Option<String>,
    pub append_config_file: String,
}

#[derive(Debug, PartialEq)]
pub struct Core {
    pub file: String,
    pub download_url: String,
}

#[derive(Debug, PartialEq)]
pub struct LaunchCommand {
    pub command: String,
    pub args: Vec<String>,
    /// RetroArch settings layered over the user's own config for this launch only.
    pub append_config: Vec<(&'static str, String)>,
    /// Save folders that must exist before the emulator starts.
    pub create_dirs: Vec<String>,
    pub core: Core,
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

    pub fn message(&self, emulator: &EmulatorDef) -> String {
        match self {
            LaunchError::UnsupportedSystem(system) => {
                format!("No emulator for {} yet.", systems::display_name(system))
            }
            LaunchError::UnsupportedHost(_) => {
                format!("{} can't run on this computer yet.", emulator.name)
            }
            LaunchError::EmulatorNotInstalled(_) => format!("{} isn't installed.", emulator.name),
        }
    }
}

/// The macOS command that opens `rom_path` in the emulator with the library's save folders.
pub fn build_launch_command(
    emulator: &EmulatorDef,
    system: &str,
    rom_path: &str,
    layout: &LibraryLayout,
    paths: &LaunchPaths,
) -> Result<LaunchCommand, LaunchError> {
    let spec = emulator
        .macos
        .ok_or(LaunchError::UnsupportedHost(emulator.id))?;
    let core = emulator
        .core(system)
        .ok_or_else(|| LaunchError::UnsupportedSystem(system.to_string()))?;
    let app_path = paths
        .app_path
        .as_deref()
        .ok_or(LaunchError::EmulatorNotInstalled(emulator.id))?;

    let saves = layout.saves(emulator.id, system);
    let states = layout.states(emulator.id, system);
    let core_file = join(
        &expand_home(spec.cores_dir, &paths.home_dir),
        &format!("{core}_libretro.dylib"),
    );
    let download = match paths.arch {
        CpuArch::Arm64 => spec.core_download_arm64,
        CpuArch::X64 => spec.core_download_x64,
    };
    Ok(LaunchCommand {
        command: join(app_path, spec.binary),
        args: vec![
            "-L".into(),
            core_file.clone(),
            "--appendconfig".into(),
            paths.append_config_file.clone(),
            rom_path.to_string(),
        ],
        append_config: vec![
            ("system_directory", layout.bios()),
            ("savefile_directory", saves.clone()),
            ("savestate_directory", states.clone()),
            ("sort_savefiles_enable", "false".into()),
            ("sort_savestates_enable", "false".into()),
        ],
        create_dirs: vec![saves, states],
        core: Core {
            file: core_file,
            download_url: download.replace("{core}", core),
        },
    })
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
    use super::super::catalog::RETROARCH;
    use super::*;

    fn layout() -> LibraryLayout {
        LibraryLayout::new("/Volumes/SSD/Emulation")
    }

    fn paths() -> LaunchPaths {
        LaunchPaths {
            home_dir: "/Users/pawan".into(),
            arch: CpuArch::Arm64,
            app_path: Some("/Applications/RetroArch.app".into()),
            append_config_file:
                "/Users/pawan/Library/Application Support/Pocketsync/emulators/retroarch.cfg".into(),
        }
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
        let paths = paths();
        let launch = build_launch_command(&RETROARCH, "snes", rom, &layout(), &paths).unwrap();
        let core_file =
            "/Users/pawan/Library/Application Support/RetroArch/cores/snes9x_libretro.dylib";
        assert_eq!(
            launch.command,
            "/Applications/RetroArch.app/Contents/MacOS/RetroArch"
        );
        assert_eq!(
            launch.args,
            [
                "-L",
                core_file,
                "--appendconfig",
                &paths.append_config_file,
                rom
            ]
        );
        assert_eq!(
            launch.append_config,
            [
                (
                    "system_directory",
                    "/Volumes/SSD/Emulation/bios".to_string()
                ),
                (
                    "savefile_directory",
                    "/Volumes/SSD/Emulation/saves/retroarch/snes".into()
                ),
                (
                    "savestate_directory",
                    "/Volumes/SSD/Emulation/states/retroarch/snes".into()
                ),
                ("sort_savefiles_enable", "false".into()),
                ("sort_savestates_enable", "false".into()),
            ]
        );
        assert_eq!(
            launch.core,
            Core {
                file: core_file.into(),
                download_url:
                    "https://buildbot.libretro.com/nightly/apple/osx/arm64/latest/snes9x_libretro.dylib.zip"
                        .into(),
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
        let launch =
            build_launch_command(&RETROARCH, "gba", "/roms/a.gba", &layout(), &paths).unwrap();
        assert_eq!(launch.command, format!("{app}/Contents/MacOS/RetroArch"));
    }

    #[test]
    fn returns_a_typed_error_when_retroarch_is_not_installed() {
        let paths = LaunchPaths {
            app_path: None,
            ..paths()
        };
        let error =
            build_launch_command(&RETROARCH, "gba", "/roms/a.gba", &layout(), &paths).unwrap_err();
        assert_eq!(
            error,
            LaunchError::EmulatorNotInstalled(EmulatorId::Retroarch)
        );
        assert_eq!(error.kind(), "emulator-not-installed");
        assert_eq!(error.message(&RETROARCH), "RetroArch isn't installed.");
    }

    #[test]
    fn downloads_the_x86_64_build_of_the_core_on_intel_macs() {
        let paths = LaunchPaths {
            arch: CpuArch::X64,
            ..paths()
        };
        let launch =
            build_launch_command(&RETROARCH, "gba", "/roms/a.gba", &layout(), &paths).unwrap();
        assert_eq!(
            launch.core.download_url,
            "https://buildbot.libretro.com/nightly/apple/osx/x86_64/latest/mgba_libretro.dylib.zip"
        );
    }

    #[test]
    fn returns_a_typed_error_for_a_system_retroarch_has_no_core_for() {
        let error = build_launch_command(&RETROARCH, "ps2", "/roms/a.iso", &layout(), &paths())
            .unwrap_err();
        assert_eq!(error, LaunchError::UnsupportedSystem("ps2".into()));
        assert_eq!(error.message(&RETROARCH), "No emulator for PS2 yet.");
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
}
