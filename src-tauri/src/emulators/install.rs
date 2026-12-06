use super::catalog::{EmulatorDef, InstallSource};
use super::launch::{basename, expand_home};

/// What the download is.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Archive {
    /// A disk image holding the bundle at its root under its installed name.
    Dmg,
    /// A tarball holding one bundle at its root under any name.
    TarXz,
}

/// Copy the app bundle out of a download into the first install location that accepts it.
#[derive(Debug, PartialEq)]
pub struct AppInstall {
    pub url: String,
    pub archive: Archive,
    /// The name the bundle gets once installed.
    pub bundle_name: String,
    /// Install locations in order of preference. A present one means there is nothing to do.
    pub destinations: Vec<String>,
}

#[derive(Debug, PartialEq)]
pub enum InstallError {
    UnsupportedHost,
    NoInstallSource,
}

impl InstallError {
    pub fn kind(&self) -> &'static str {
        match self {
            InstallError::UnsupportedHost => "unsupported-host",
            InstallError::NoInstallSource => "no-install-source",
        }
    }

    pub fn message(&self, emulator: &EmulatorDef) -> String {
        match self {
            InstallError::UnsupportedHost => {
                format!("{} can't run on this computer yet.", emulator.name)
            }
            InstallError::NoInstallSource => format!(
                "Pocketsync can't install {} on this computer. Get it from its website.",
                emulator.name
            ),
        }
    }
}

pub fn plan_install(emulator: &EmulatorDef, home_dir: &str) -> Result<AppInstall, InstallError> {
    let spec = emulator
        .macos
        .as_ref()
        .ok_or(InstallError::UnsupportedHost)?;
    let (url, archive) = match &spec.install {
        Some(InstallSource::Dmg(url)) => (url, Archive::Dmg),
        Some(InstallSource::TarXz(url)) => (url, Archive::TarXz),
        None => return Err(InstallError::NoInstallSource),
    };
    let destinations: Vec<String> = spec
        .app_paths
        .iter()
        .map(|path| expand_home(path, home_dir))
        .collect();
    Ok(AppInstall {
        url: url.to_string(),
        archive,
        bundle_name: basename(&destinations[0]).to_string(),
        destinations,
    })
}

#[cfg(test)]
mod tests {
    use super::super::catalog::{emulator, EmulatorId};
    use super::*;

    #[test]
    fn installs_ppsspp_on_macos_from_the_official_universal_dmg_applications_first() {
        assert_eq!(
            plan_install(emulator(EmulatorId::Ppsspp), "/Users/pawan"),
            Ok(AppInstall {
                url: "https://www.ppsspp.org/files/1_20_4/PPSSPP_macOS.dmg".into(),
                archive: Archive::Dmg,
                bundle_name: "PPSSPPSDL.app".into(),
                destinations: vec![
                    "/Applications/PPSSPPSDL.app".into(),
                    "/Users/pawan/Applications/PPSSPPSDL.app".into()
                ],
            })
        );
    }

    #[test]
    fn installs_retroarch_on_macos_from_the_official_stable_dmg_applications_first() {
        assert_eq!(
            plan_install(emulator(EmulatorId::Retroarch), "/Users/pawan"),
            Ok(AppInstall {
                url: "https://buildbot.libretro.com/stable/1.22.2/apple/osx/universal/RetroArch_Metal.dmg".into(),
                archive: Archive::Dmg,
                bundle_name: "RetroArch.app".into(),
                destinations: vec![
                    "/Applications/RetroArch.app".into(),
                    "/Users/pawan/Applications/RetroArch.app".into()
                ],
            })
        );
    }

    #[test]
    fn installs_pcsx2_on_macos_from_the_official_tarball_as_pcsx2_app() {
        assert_eq!(
            plan_install(emulator(EmulatorId::Pcsx2), "/Users/pawan"),
            Ok(AppInstall {
                url: "https://github.com/PCSX2/pcsx2/releases/download/v2.8.2/pcsx2-v2.8.2-macos-Qt.tar.xz".into(),
                archive: Archive::TarXz,
                bundle_name: "PCSX2.app".into(),
                destinations: vec![
                    "/Applications/PCSX2.app".into(),
                    "/Users/pawan/Applications/PCSX2.app".into()
                ],
            })
        );
    }

    #[test]
    fn returns_a_typed_error_when_the_catalog_has_no_install_source_for_the_host() {
        let mut without_install = emulator(EmulatorId::Retroarch).clone();
        without_install.macos.as_mut().unwrap().install = None;
        let error = plan_install(&without_install, "/Users/pawan").unwrap_err();
        assert_eq!(error.kind(), "no-install-source");
        assert_eq!(
            error.message(&without_install),
            "Pocketsync can't install RetroArch on this computer. Get it from its website."
        );
    }

    #[test]
    fn returns_a_typed_error_when_the_emulator_does_not_run_on_the_host() {
        let no_hosts = EmulatorDef {
            macos: None,
            ..emulator(EmulatorId::Retroarch).clone()
        };
        assert_eq!(
            plan_install(&no_hosts, "/Users/pawan"),
            Err(InstallError::UnsupportedHost)
        );
    }
}
