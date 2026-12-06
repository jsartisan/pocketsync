use super::catalog::{EmulatorDef, InstallSource};
use super::launch::{basename, expand_home};

/// Copy the app bundle out of a disk image into the first install location that accepts it.
#[derive(Debug, PartialEq)]
pub struct DmgInstall {
    pub url: String,
    /// The bundle's name at the image's root, the same name it gets once installed.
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

pub fn plan_install(emulator: &EmulatorDef, home_dir: &str) -> Result<DmgInstall, InstallError> {
    let spec = emulator.macos.ok_or(InstallError::UnsupportedHost)?;
    let Some(InstallSource::Dmg { url }) = spec.install else {
        return Err(InstallError::NoInstallSource);
    };
    let destinations: Vec<String> = spec
        .app_paths
        .iter()
        .map(|path| expand_home(path, home_dir))
        .collect();
    Ok(DmgInstall {
        url: url.to_string(),
        bundle_name: basename(&destinations[0]).to_string(),
        destinations,
    })
}

#[cfg(test)]
mod tests {
    use super::super::catalog::{PPSSPP, RETROARCH};
    use super::*;

    #[test]
    fn installs_ppsspp_on_macos_from_the_official_universal_dmg_applications_first() {
        assert_eq!(
            plan_install(&PPSSPP, "/Users/pawan"),
            Ok(DmgInstall {
                url: "https://www.ppsspp.org/files/1_20_4/PPSSPP_macOS.dmg".into(),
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
            plan_install(&RETROARCH, "/Users/pawan"),
            Ok(DmgInstall {
                url: "https://buildbot.libretro.com/stable/1.22.2/apple/osx/universal/RetroArch_Metal.dmg".into(),
                bundle_name: "RetroArch.app".into(),
                destinations: vec![
                    "/Applications/RetroArch.app".into(),
                    "/Users/pawan/Applications/RetroArch.app".into()
                ],
            })
        );
    }

    #[test]
    fn returns_a_typed_error_when_the_catalog_has_no_install_source_for_the_host() {
        let mut macos = RETROARCH.macos.unwrap();
        macos.install = None;
        let without_install = EmulatorDef {
            macos: Some(macos),
            ..RETROARCH
        };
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
            steamos: None,
            ..RETROARCH
        };
        assert_eq!(
            plan_install(&no_hosts, "/Users/pawan"),
            Err(InstallError::UnsupportedHost)
        );
    }
}
