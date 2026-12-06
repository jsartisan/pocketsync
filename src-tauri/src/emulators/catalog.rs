use serde::Deserialize;

pub const RETROARCH_FLATPAK: &str = "org.libretro.RetroArch";

/// The renderer's `EmulatorId`.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EmulatorId {
    Retroarch,
}

impl EmulatorId {
    pub fn as_str(self) -> &'static str {
        match self {
            EmulatorId::Retroarch => "retroarch",
        }
    }
}

/// Where to get the emulator itself. A `Dmg` holds the app bundle at its root, named like `app_paths`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum InstallSource {
    Dmg { url: &'static str },
}

/// How the emulator runs on a Mac. `~` stands for the user's home folder.
#[derive(Debug, Clone, Copy)]
pub struct MacHost {
    /// Install locations in the order installs try them. Any one present means it is installed.
    pub app_paths: &'static [&'static str],
    /// The executable, relative to the app bundle.
    pub binary: &'static str,
    pub cores_dir: &'static str,
    /// `{core}` stands for the core's name.
    pub core_download_arm64: &'static str,
    pub core_download_x64: &'static str,
    pub install: Option<InstallSource>,
}

/// An emulator installed from Flathub, as on SteamOS, whose root filesystem is read-only.
#[derive(Debug, Clone, Copy)]
pub struct FlatpakHost {
    pub app_id: &'static str,
    pub cores_dir: &'static str,
    /// x86_64 Linux core download URL. `{core}` stands for the core's name.
    pub core_download: &'static str,
}

#[derive(Debug, Clone, Copy)]
pub struct EmulatorDef {
    pub id: EmulatorId,
    pub name: &'static str,
    /// System code to libretro core.
    pub systems: &'static [(&'static str, &'static str)],
    pub macos: Option<MacHost>,
    pub steamos: Option<FlatpakHost>,
}

impl EmulatorDef {
    pub fn core(&self, system: &str) -> Option<&'static str> {
        self.systems
            .iter()
            .find(|(code, _)| *code == system)
            .map(|(_, core)| *core)
    }
}

pub const RETROARCH: EmulatorDef = EmulatorDef {
    id: EmulatorId::Retroarch,
    name: "RetroArch",
    systems: &[
        ("nes", "mesen"),
        ("snes", "snes9x"),
        ("vb", "mednafen_vb"),
        ("n64", "mupen64plus_next"),
        ("gc", "dolphin"),
        ("wii", "dolphin"),
        ("gb", "gambatte"),
        ("gbc", "gambatte"),
        ("gba", "mgba"),
        ("nds", "melonds"),
        ("ndsi", "melonds"),
        ("n3ds", "azahar"),
        ("ngp", "mednafen_ngp"),
        ("genesis", "genesis_plus_gx"),
        ("sms", "genesis_plus_gx"),
        ("gg", "genesis_plus_gx"),
        ("psx", "pcsx_rearmed"),
        ("psp", "ppsspp"),
        ("lynx", "handy"),
        ("atari2600", "stella"),
        ("pce", "mednafen_pce_fast"),
        ("msx", "bluemsx"),
        ("ws", "mednafen_wswan"),
        ("arcade", "fbneo"),
    ],
    macos: Some(MacHost {
        app_paths: &["/Applications/RetroArch.app", "~/Applications/RetroArch.app"],
        binary: "Contents/MacOS/RetroArch",
        cores_dir: "~/Library/Application Support/RetroArch/cores",
        core_download_arm64:
            "https://buildbot.libretro.com/nightly/apple/osx/arm64/latest/{core}_libretro.dylib.zip",
        core_download_x64:
            "https://buildbot.libretro.com/nightly/apple/osx/x86_64/latest/{core}_libretro.dylib.zip",
        // The latest stable release on 2026-12-06. A newer one lives at https://buildbot.libretro.com/stable/.
        install: Some(InstallSource::Dmg {
            url: "https://buildbot.libretro.com/stable/1.22.2/apple/osx/universal/RetroArch_Metal.dmg",
        }),
    }),
    steamos: Some(FlatpakHost {
        app_id: RETROARCH_FLATPAK,
        cores_dir: "~/.var/app/org.libretro.RetroArch/config/retroarch/cores",
        core_download: "https://buildbot.libretro.com/nightly/linux/x86_64/latest/{core}_libretro.so.zip",
    }),
};

pub fn emulator(id: EmulatorId) -> &'static EmulatorDef {
    match id {
        EmulatorId::Retroarch => &RETROARCH,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_a_core_for_every_system_retroarch_lists() {
        assert!(!RETROARCH.systems.is_empty());
        for (system, core) in RETROARCH.systems {
            assert!(crate::systems::find(system).is_some(), "{system}");
            assert!(
                core.chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_'),
                "{system}"
            );
        }
    }
}
