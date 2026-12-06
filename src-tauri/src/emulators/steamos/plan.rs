use serde_json::Value;

use super::config_files::{merge_esde_settings, merge_retroarch_config};
use crate::emulators::catalog::{emulator, player, EmulatorId, Platform, Player, STEAMOS_CORES};
use crate::emulators::launch::{dirname, expand_home, join};

pub type EditText = Box<dyn Fn(Option<&str>) -> String + Send>;
pub type EditBytes = Box<dyn Fn(Option<&[u8]>) -> Result<Vec<u8>, String> + Send>;

/// What one step does. Each converges, so running a plan twice changes nothing the second time.
pub enum StepAction {
    Run {
        command: String,
        args: Vec<String>,
    },
    Download {
        url: String,
        dest: String,
        md5: Option<String>,
        executable: bool,
    },
    DownloadZip {
        url: String,
        dir: String,
        expect: String,
    },
    Edit {
        file: String,
        apply: EditText,
    },
    EditBytes {
        file: String,
        apply: EditBytes,
    },
    Copy {
        files: Vec<(String, String)>,
    },
}

pub struct SetupStep {
    pub label: String,
    pub action: StepAction,
}

#[derive(Debug, Clone, PartialEq)]
pub struct EsdePackage {
    pub url: String,
    pub md5: String,
}

pub struct DeckSetupInput<'a> {
    pub home_dir: &'a str,
    /// Folder that holds Emulation/, the device's sync root.
    pub root: &'a str,
    pub esde: EsdePackage,
    /// Systems in the library, so only their cores are fetched.
    pub systems: &'a [String],
}

const ESDE_APPIMAGE: &str = "Applications/ES-DE.AppImage";

pub fn plan_deck_setup(input: DeckSetupInput) -> Vec<SetupStep> {
    let home = input.home_dir;
    let emulation = join(input.root, "Emulation");
    let cores_dir = expand_home(STEAMOS_CORES.dir, home);
    let retroarch_config = join(dirname(&cores_dir), "retroarch.cfg");

    let mut cores = Vec::new();
    let mut standalone = Vec::new();
    for system in input.systems {
        match player(Platform::Linux, system) {
            Some(Player::Libretro { core }) => cores.push(core),
            Some(standalone_player) => standalone.push(emulator(standalone_player.emulator())),
            None => {}
        }
    }
    cores.sort_unstable();
    cores.dedup();
    standalone.sort_unstable_by_key(|def| def.id);
    standalone.dedup_by_key(|def| def.id);

    let run = |label: &str, args: &[&str]| SetupStep {
        label: label.into(),
        action: StepAction::Run {
            command: "flatpak".into(),
            args: args.iter().map(|arg| arg.to_string()).collect(),
        },
    };
    let mut steps = vec![run(
        "Add the Flathub app store",
        &[
            "remote-add",
            "--user",
            "--if-not-exists",
            "flathub",
            "https://dl.flathub.org/repo/flathub.flatpakrepo",
        ],
    )];
    // RetroArch always installs, as ES-DE's default for most systems.
    for def in std::iter::once(emulator(EmulatorId::Retroarch)).chain(standalone) {
        let Some(flatpak) = &def.linux else {
            continue;
        };
        steps.push(run(
            &format!("Install {}", def.name),
            &[
                "install",
                "--user",
                "--noninteractive",
                "--or-update",
                "flathub",
                &flatpak.flatpak,
            ],
        ));
    }
    steps.extend(cores.iter().map(|core| SetupStep {
        label: format!("Download the {core} core"),
        action: StepAction::DownloadZip {
            url: STEAMOS_CORES.download.replace("{core}", core),
            dir: cores_dir.clone(),
            expect: format!("{core}_libretro.so"),
        },
    }));

    let retroarch_updates = vec![
        ("system_directory", join(&emulation, "bios")),
        ("savefile_directory", join(&emulation, "saves/retroarch")),
        ("savestate_directory", join(&emulation, "states/retroarch")),
        ("sort_savefiles_by_content_enable", "true".into()),
        ("sort_savestates_by_content_enable", "true".into()),
    ];
    let esde_updates = vec![
        ("ROMDirectory", join(&emulation, "roms")),
        ("MediaDirectory", join(&emulation, "tools/downloaded_media")),
    ];
    steps.push(SetupStep {
        label: "Point RetroArch at Emulation/bios, saves and states".into(),
        action: StepAction::Edit {
            file: retroarch_config,
            apply: Box::new(move |current| merge_retroarch_config(current, &retroarch_updates)),
        },
    });
    steps.push(SetupStep {
        label: "Install ES-DE".into(),
        action: StepAction::Download {
            url: input.esde.url,
            dest: join(home, ESDE_APPIMAGE),
            md5: Some(input.esde.md5),
            executable: true,
        },
    });
    steps.push(SetupStep {
        label: "Point ES-DE at Emulation/roms and its media".into(),
        action: StepAction::Edit {
            file: join(home, "ES-DE/settings/es_settings.xml"),
            apply: Box::new(move |current| merge_esde_settings(current, &esde_updates)),
        },
    });
    steps
}

/// Picks the Steam Deck build from ES-DE's latest_release.json.
pub fn esde_steam_deck_package(release: &Value) -> Result<EsdePackage, String> {
    let entry = release["stable"]["packages"]
        .as_array()
        .and_then(|packages| {
            packages
                .iter()
                .find(|entry| entry["name"] == "LinuxSteamDeckAppImage")
        });
    match entry.map(|entry| (entry["url"].as_str(), entry["md5"].as_str())) {
        Some((Some(url), Some(md5))) => Ok(EsdePackage {
            url: url.into(),
            md5: md5.into(),
        }),
        _ => Err("ES-DE release info has no Steam Deck AppImage.".into()),
    }
}
