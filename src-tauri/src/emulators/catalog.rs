use serde::{Deserialize, Serialize};

pub const RETROARCH_FLATPAK: &str = "org.libretro.RetroArch";
pub const PPSSPP_FLATPAK: &str = "org.ppsspp.PPSSPP";
pub const PCSX2_FLATPAK: &str = "net.pcsx2.PCSX2";
/// Where PCSX2 keeps PCSX2.ini on a Mac. It reads its BIOS, memory card and save state folders from it.
pub const PCSX2_MACOS_INI: &str = "~/Library/Application Support/PCSX2/inis/PCSX2.ini";
/// PPSSPP's macOS bundle identifier, the `defaults` domain that holds its memory stick setting.
pub const PPSSPP_BUNDLE_ID: &str = "org.ppsspp.ppsspp";

/// The renderer's `EmulatorId`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EmulatorId {
    Retroarch,
    Ppsspp,
    Pcsx2,
}

impl EmulatorId {
    pub fn as_str(self) -> &'static str {
        match self {
            EmulatorId::Retroarch => "retroarch",
            EmulatorId::Ppsspp => "ppsspp",
            EmulatorId::Pcsx2 => "pcsx2",
        }
    }
}

/// An emulator that opens the ROM itself, with no libretro core.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Standalone {
    Ppsspp,
    Pcsx2,
}

/// What plays a system. Every system plays in exactly one emulator.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Player {
    /// RetroArch with this libretro core.
    Libretro {
        core: &'static str,
    },
    Standalone(Standalone),
}

impl Player {
    pub fn emulator(self) -> EmulatorId {
        match self {
            Player::Libretro { .. } => EmulatorId::Retroarch,
            Player::Standalone(Standalone::Ppsspp) => EmulatorId::Ppsspp,
            Player::Standalone(Standalone::Pcsx2) => EmulatorId::Pcsx2,
        }
    }
}

const fn core(core: &'static str) -> Player {
    Player::Libretro { core }
}

/// Which emulator plays each system code. A system missing here has no emulator yet.
pub const PLAYERS: &[(&str, Player)] = &[
    ("nes", core("mesen")),
    ("snes", core("snes9x")),
    ("vb", core("mednafen_vb")),
    ("n64", core("mupen64plus_next")),
    ("gc", core("dolphin")),
    ("wii", core("dolphin")),
    ("gb", core("gambatte")),
    ("gbc", core("gambatte")),
    ("gba", core("mgba")),
    ("nds", core("melonds")),
    ("ndsi", core("melonds")),
    ("n3ds", core("azahar")),
    ("ngp", core("mednafen_ngp")),
    ("genesis", core("genesis_plus_gx")),
    ("sms", core("genesis_plus_gx")),
    ("gg", core("genesis_plus_gx")),
    ("psx", core("pcsx_rearmed")),
    ("psp", Player::Standalone(Standalone::Ppsspp)),
    ("ps2", Player::Standalone(Standalone::Pcsx2)),
    ("lynx", core("handy")),
    ("atari2600", core("stella")),
    ("pce", core("mednafen_pce_fast")),
    ("msx", core("bluemsx")),
    ("ws", core("mednafen_wswan")),
    ("arcade", core("fbneo")),
];

pub fn player(system: &str) -> Option<Player> {
    PLAYERS
        .iter()
        .find(|(code, _)| *code == system)
        .map(|(_, player)| *player)
}

/// Where to get the emulator itself. A `Dmg` holds the app bundle at its root, named like
/// `app_paths`. A `TarXz` holds one app bundle at its root under any name, such as a versioned one.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum InstallSource {
    Dmg { url: &'static str },
    TarXz { url: &'static str },
}

/// How the emulator runs on a Mac. `~` stands for the user's home folder.
#[derive(Debug, Clone, Copy)]
pub struct MacHost {
    /// Install locations in the order installs try them. Any one present means it is installed.
    pub app_paths: &'static [&'static str],
    /// The executable, relative to the app bundle.
    pub binary: &'static str,
    pub install: Option<InstallSource>,
}

/// An emulator installed from Flathub, as on SteamOS, whose root filesystem is read-only.
#[derive(Debug, Clone, Copy)]
pub struct FlatpakHost {
    pub app_id: &'static str,
}

#[derive(Debug, Clone, Copy)]
pub struct EmulatorDef {
    pub id: EmulatorId,
    pub name: &'static str,
    pub macos: Option<MacHost>,
    pub steamos: Option<FlatpakHost>,
}

/// Where RetroArch keeps libretro cores on a Mac, and where to download a missing one per CPU.
/// `{core}` stands for the core's name, `~` for the user's home folder.
pub struct MacCores {
    pub dir: &'static str,
    pub download_arm64: &'static str,
    pub download_x64: &'static str,
}

/// The same for RetroArch's Flatpak. The Deck is x86_64 only.
pub struct FlatpakCores {
    pub dir: &'static str,
    pub download: &'static str,
}

pub const MACOS_CORES: MacCores = MacCores {
    dir: "~/Library/Application Support/RetroArch/cores",
    download_arm64:
        "https://buildbot.libretro.com/nightly/apple/osx/arm64/latest/{core}_libretro.dylib.zip",
    download_x64:
        "https://buildbot.libretro.com/nightly/apple/osx/x86_64/latest/{core}_libretro.dylib.zip",
};

pub const STEAMOS_CORES: FlatpakCores = FlatpakCores {
    dir: "~/.var/app/org.libretro.RetroArch/config/retroarch/cores",
    download: "https://buildbot.libretro.com/nightly/linux/x86_64/latest/{core}_libretro.so.zip",
};

pub const RETROARCH: EmulatorDef = EmulatorDef {
    id: EmulatorId::Retroarch,
    name: "RetroArch",
    macos: Some(MacHost {
        app_paths: &["/Applications/RetroArch.app", "~/Applications/RetroArch.app"],
        binary: "Contents/MacOS/RetroArch",
        // The latest stable release on 2026-12-06. A newer one lives at https://buildbot.libretro.com/stable/.
        install: Some(InstallSource::Dmg {
            url: "https://buildbot.libretro.com/stable/1.22.2/apple/osx/universal/RetroArch_Metal.dmg",
        }),
    }),
    steamos: Some(FlatpakHost {
        app_id: RETROARCH_FLATPAK,
    }),
};

pub const PPSSPP: EmulatorDef = EmulatorDef {
    id: EmulatorId::Ppsspp,
    name: "PPSSPP",
    macos: Some(MacHost {
        app_paths: &[
            "/Applications/PPSSPPSDL.app",
            "~/Applications/PPSSPPSDL.app",
        ],
        binary: "Contents/MacOS/PPSSPPSDL",
        // The latest stable release on 2026-12-06, a universal build. Newer ones are listed at
        // https://www.ppsspp.org/download/.
        install: Some(InstallSource::Dmg {
            url: "https://www.ppsspp.org/files/1_20_4/PPSSPP_macOS.dmg",
        }),
    }),
    steamos: Some(FlatpakHost {
        app_id: PPSSPP_FLATPAK,
    }),
};

pub const PCSX2: EmulatorDef = EmulatorDef {
    id: EmulatorId::Pcsx2,
    name: "PCSX2",
    macos: Some(MacHost {
        app_paths: &["/Applications/PCSX2.app", "~/Applications/PCSX2.app"],
        binary: "Contents/MacOS/PCSX2",
        // The latest stable release on 2026-12-06. Newer ones are listed at https://pcsx2.net/downloads.
        install: Some(InstallSource::TarXz {
            url: "https://github.com/PCSX2/pcsx2/releases/download/v2.8.2/pcsx2-v2.8.2-macos-Qt.tar.xz",
        }),
    }),
    steamos: Some(FlatpakHost {
        app_id: PCSX2_FLATPAK,
    }),
};

pub fn emulator(id: EmulatorId) -> &'static EmulatorDef {
    match id {
        EmulatorId::Retroarch => &RETROARCH,
        EmulatorId::Ppsspp => &PPSSPP,
        EmulatorId::Pcsx2 => &PCSX2,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plays_psp_and_ps2_in_standalone_emulators_and_every_other_system_in_a_retroarch_core() {
        assert_eq!(player("psp"), Some(Player::Standalone(Standalone::Ppsspp)));
        assert_eq!(player("psp").unwrap().emulator(), EmulatorId::Ppsspp);
        assert_eq!(player("ps2").unwrap().emulator(), EmulatorId::Pcsx2);
        assert_eq!(player("snes"), Some(Player::Libretro { core: "snes9x" }));
        assert_eq!(player("snes").unwrap().emulator(), EmulatorId::Retroarch);
        assert_eq!(player("switch"), None);
        let standalone: Vec<_> = PLAYERS
            .iter()
            .filter(|(_, player)| matches!(player, Player::Standalone(_)))
            .map(|(system, _)| *system)
            .collect();
        assert_eq!(standalone, ["psp", "ps2"]);
    }

    #[test]
    fn routes_only_known_systems_each_once_with_well_formed_core_names() {
        for (index, (system, player)) in PLAYERS.iter().enumerate() {
            assert!(crate::systems::get(system).is_some(), "{system}");
            assert!(
                PLAYERS[..index].iter().all(|(seen, _)| seen != system),
                "{system} is routed twice"
            );
            if let Player::Libretro { core } = player {
                assert!(
                    core.chars()
                        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_'),
                    "{system}"
                );
            }
        }
    }

    #[test]
    fn every_emulator_a_system_plays_in_runs_on_macos_and_steamos() {
        for (system, player) in PLAYERS {
            let def = emulator(player.emulator());
            assert!(def.macos.is_some(), "{system}");
            assert!(def.steamos.is_some(), "{system}");
        }
    }
}
