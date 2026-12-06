pub mod config_files;
pub mod deck;
pub mod plan;
pub mod shortcuts;
pub mod steam_plan;
pub mod vdf;

use std::path::Path;

use md5::{Digest, Md5};
use serde::Serialize;

use plan::{SetupStep, StepAction};

/// Every side effect the Deck setup needs, so the plan and runner stay testable.
pub trait SetupHost {
    fn exec(&mut self, command: &str, args: &[String]) -> Result<(), String>;
    fn read_file(&mut self, file: &str) -> Option<Vec<u8>>;
    fn write_file(&mut self, file: &str, data: &[u8], executable: bool) -> Result<(), String>;
    fn download(&mut self, url: &str) -> Result<Vec<u8>, String>;
    fn unzip(&mut self, zip: &[u8], dir: &str) -> Result<(), String>;
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum StepStatus {
    Done,
    Skipped,
    Failed,
}

/// The renderer's `DeckSetupStepResult`.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct StepResult {
    pub label: String,
    pub status: StepStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

fn md5_hex(data: &[u8]) -> String {
    Md5::digest(data)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

fn run_step(action: &StepAction, host: &mut dyn SetupHost) -> Result<StepStatus, String> {
    match action {
        StepAction::Run { command, args } => {
            host.exec(command, args)?;
            Ok(StepStatus::Done)
        }
        StepAction::Download {
            url,
            dest,
            md5,
            executable,
        } => {
            let current = host.read_file(dest);
            if let (Some(current), Some(md5)) = (&current, md5) {
                if md5_hex(current) == *md5 {
                    return Ok(StepStatus::Skipped);
                }
            }
            let data = host.download(url)?;
            if md5.as_ref().is_some_and(|md5| md5_hex(&data) != *md5) {
                return Err("Download checksum did not match.".into());
            }
            host.write_file(dest, &data, *executable)?;
            Ok(StepStatus::Done)
        }
        StepAction::DownloadZip { url, dir, expect } => {
            let expected = format!("{}/{expect}", dir.trim_end_matches('/'));
            if host.read_file(&expected).is_some() {
                return Ok(StepStatus::Skipped);
            }
            let zip = host.download(url)?;
            host.unzip(&zip, dir)?;
            if host.read_file(&expected).is_none() {
                return Err(format!("The archive had no {expect}."));
            }
            Ok(StepStatus::Done)
        }
        StepAction::EditBytes { file, apply } => {
            let current = host.read_file(file);
            let next = apply(current.as_deref())?;
            if current.as_deref() == Some(next.as_slice()) {
                return Ok(StepStatus::Skipped);
            }
            host.write_file(file, &next, false)?;
            Ok(StepStatus::Done)
        }
        StepAction::Copy { files } => {
            let mut copied = 0;
            for (from, to) in files {
                let data = host
                    .read_file(from)
                    .ok_or_else(|| format!("Missing {from}"))?;
                if host.read_file(to).as_deref() == Some(data.as_slice()) {
                    continue;
                }
                host.write_file(to, &data, false)?;
                copied += 1;
            }
            Ok(if copied > 0 {
                StepStatus::Done
            } else {
                StepStatus::Skipped
            })
        }
        StepAction::Edit { file, apply } => {
            let current = host
                .read_file(file)
                .map(|bytes| String::from_utf8_lossy(&bytes).into_owned());
            let next = apply(current.as_deref());
            if current.as_deref() == Some(next.as_str()) {
                return Ok(StepStatus::Skipped);
            }
            host.write_file(file, next.as_bytes(), false)?;
            Ok(StepStatus::Done)
        }
    }
}

/// Runs every step and reports each, so one failed core doesn't stop the rest.
pub fn run_deck_setup(steps: &[SetupStep], host: &mut dyn SetupHost) -> Vec<StepResult> {
    steps
        .iter()
        .map(|step| match run_step(&step.action, host) {
            Ok(status) => StepResult {
                label: step.label.clone(),
                status,
                detail: None,
            },
            Err(detail) => StepResult {
                label: step.label.clone(),
                status: StepStatus::Failed,
                detail: Some(detail),
            },
        })
        .collect()
}

/// The real machine: processes, files, HTTP and zip archives.
pub struct SystemHost;

impl SetupHost for SystemHost {
    fn exec(&mut self, command: &str, args: &[String]) -> Result<(), String> {
        let args: Vec<&std::ffi::OsStr> = args.iter().map(|arg| arg.as_ref()).collect();
        super::run(command, &args)
    }

    fn read_file(&mut self, file: &str) -> Option<Vec<u8>> {
        std::fs::read(file).ok()
    }

    fn write_file(&mut self, file: &str, data: &[u8], executable: bool) -> Result<(), String> {
        let path = Path::new(file);
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).map_err(|err| err.to_string())?;
        }
        std::fs::write(path, data).map_err(|err| err.to_string())?;
        #[cfg(unix)]
        if executable {
            use std::os::unix::fs::PermissionsExt;
            std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o755))
                .map_err(|err| err.to_string())?;
        }
        #[cfg(not(unix))]
        let _ = executable;
        Ok(())
    }

    fn download(&mut self, url: &str) -> Result<Vec<u8>, String> {
        super::download(url)
    }

    fn unzip(&mut self, zip: &[u8], dir: &str) -> Result<(), String> {
        super::unzip_flat(zip, Path::new(dir))
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use super::plan::{esde_steam_deck_package, plan_deck_setup, DeckSetupInput, EsdePackage};
    use super::*;

    /// An in-memory Deck: files, the commands it ran, and downloads served from a table.
    struct FakeDeck {
        files: HashMap<String, Vec<u8>>,
        commands: Vec<String>,
        downloads: HashMap<String, Vec<u8>>,
    }

    impl SetupHost for FakeDeck {
        fn exec(&mut self, command: &str, args: &[String]) -> Result<(), String> {
            self.commands.push(
                std::iter::once(command.to_string())
                    .chain(args.iter().cloned())
                    .collect::<Vec<_>>()
                    .join(" "),
            );
            Ok(())
        }
        fn read_file(&mut self, file: &str) -> Option<Vec<u8>> {
            self.files.get(file).cloned()
        }
        fn write_file(&mut self, file: &str, data: &[u8], _: bool) -> Result<(), String> {
            self.files.insert(file.into(), data.to_vec());
            Ok(())
        }
        fn download(&mut self, url: &str) -> Result<Vec<u8>, String> {
            self.downloads
                .get(url)
                .cloned()
                .ok_or_else(|| format!("HTTP 404: {url}"))
        }
        fn unzip(&mut self, zip: &[u8], dir: &str) -> Result<(), String> {
            self.files.insert(
                format!("{dir}/{}", String::from_utf8_lossy(zip)),
                zip.to_vec(),
            );
            Ok(())
        }
    }

    const APP_IMAGE: &[u8] = b"es-de appimage";
    const CORES_DIR: &str = "/home/deck/.var/app/org.libretro.RetroArch/config/retroarch/cores";

    fn esde() -> EsdePackage {
        EsdePackage {
            url: "https://example.test/ES-DE.AppImage".into(),
            md5: md5_hex(APP_IMAGE),
        }
    }

    fn core_url(core: &str) -> String {
        format!("https://buildbot.libretro.com/nightly/linux/x86_64/latest/{core}_libretro.so.zip")
    }

    fn systems() -> Vec<String> {
        ["snes", "gba", "gb", "gbc"].map(String::from).to_vec()
    }

    fn plan(systems: &[String]) -> Vec<SetupStep> {
        plan_deck_setup(DeckSetupInput {
            home_dir: "/home/deck",
            root: "/run/media/deck/SD",
            esde: esde(),
            systems,
        })
    }

    fn deck() -> FakeDeck {
        let mut downloads = HashMap::from([(esde().url, APP_IMAGE.to_vec())]);
        for core in ["gambatte", "mgba", "snes9x"] {
            downloads.insert(core_url(core), format!("{core}_libretro.so").into_bytes());
        }
        FakeDeck {
            files: HashMap::new(),
            commands: Vec::new(),
            downloads,
        }
    }

    fn text(deck: &FakeDeck, file: &str) -> String {
        String::from_utf8_lossy(&deck.files[file]).into_owned()
    }

    #[test]
    fn fetches_one_core_per_emulator_core_the_library_needs() {
        let labels: Vec<_> = plan(&systems())
            .into_iter()
            .filter(|step| matches!(step.action, StepAction::DownloadZip { .. }))
            .map(|step| step.label)
            .collect();
        assert_eq!(
            labels,
            [
                "Download the gambatte core",
                "Download the mgba core",
                "Download the snes9x core"
            ]
        );
    }

    #[test]
    fn installs_ppsspp_from_flathub_for_psp_games_instead_of_a_retroarch_core() {
        let mut deck = deck();
        let systems = ["psp", "snes"].map(String::from).to_vec();
        let steps = plan(&systems);
        let installs: Vec<_> = steps
            .iter()
            .map(|step| step.label.as_str())
            .filter(|label| label.starts_with("Install") || label.starts_with("Download"))
            .collect();
        assert_eq!(
            installs,
            [
                "Install RetroArch",
                "Install PPSSPP",
                "Download the snes9x core",
                "Install ES-DE"
            ]
        );
        run_deck_setup(&steps, &mut deck);
        assert!(deck.commands.contains(
            &"flatpak install --user --noninteractive --or-update flathub org.ppsspp.PPSSPP".into()
        ));
    }

    #[test]
    fn picks_the_steam_deck_app_image_from_the_release_info() {
        let release = serde_json::json!({ "stable": { "packages": [
            { "name": "LinuxAppImage", "url": "a", "md5": "1" },
            { "name": "LinuxSteamDeckAppImage", "url": "b", "md5": "2" },
        ]}});
        assert_eq!(
            esde_steam_deck_package(&release),
            Ok(EsdePackage {
                url: "b".into(),
                md5: "2".into()
            })
        );
        assert!(esde_steam_deck_package(&serde_json::json!({})).is_err());
    }

    #[test]
    fn installs_retroarch_cores_and_esde_and_points_both_at_the_deck_folders() {
        let mut deck = deck();
        let results = run_deck_setup(&plan(&systems()), &mut deck);
        assert!(results
            .iter()
            .all(|result| result.status == StepStatus::Done));
        assert!(deck.commands.contains(
            &"flatpak install --user --noninteractive --or-update flathub org.libretro.RetroArch"
                .into()
        ));
        assert!(deck
            .files
            .contains_key(&format!("{CORES_DIR}/snes9x_libretro.so")));
        assert_eq!(
            deck.files["/home/deck/Applications/ES-DE.AppImage"],
            APP_IMAGE
        );
        assert!(text(
            &deck,
            "/home/deck/.var/app/org.libretro.RetroArch/config/retroarch/retroarch.cfg"
        )
        .contains("system_directory = \"/run/media/deck/SD/Emulation/bios\""));
        assert!(
            text(&deck, "/home/deck/ES-DE/settings/es_settings.xml").contains(
                "<string name=\"ROMDirectory\" value=\"/run/media/deck/SD/Emulation/roms\" />"
            )
        );
    }

    #[test]
    fn skips_finished_downloads_and_edits_when_run_again() {
        let mut deck = deck();
        let steps = plan(&systems());
        run_deck_setup(&steps, &mut deck);
        let again: Vec<_> = run_deck_setup(&steps, &mut deck)
            .into_iter()
            .filter(|result| result.status != StepStatus::Skipped)
            .map(|result| result.label)
            .collect();
        assert_eq!(again, ["Add the Flathub app store", "Install RetroArch"]);
    }

    #[test]
    fn keeps_going_after_one_step_fails_and_reports_it() {
        let mut deck = deck();
        deck.downloads.remove(&core_url("mgba"));
        let results = run_deck_setup(&plan(&systems()), &mut deck);
        let failed = results
            .iter()
            .find(|result| result.status == StepStatus::Failed)
            .unwrap();
        assert_eq!(failed.label, "Download the mgba core");
        assert!(failed.detail.as_ref().unwrap().contains("404"));
        assert!(deck
            .files
            .contains_key("/home/deck/ES-DE/settings/es_settings.xml"));
    }

    #[test]
    fn refuses_an_esde_download_whose_checksum_is_wrong() {
        let mut deck = deck();
        deck.downloads.insert(esde().url, b"tampered".to_vec());
        let results = run_deck_setup(&plan(&[]), &mut deck);
        let esde_result = results
            .iter()
            .find(|result| result.label == "Install ES-DE")
            .unwrap();
        assert_eq!(esde_result.status, StepStatus::Failed);
        assert!(!deck
            .files
            .contains_key("/home/deck/Applications/ES-DE.AppImage"));
    }
}
