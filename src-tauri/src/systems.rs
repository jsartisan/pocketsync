/// One supported system: its code, the name the renderer shows, and ES-DE's folder for it.
pub struct System {
    pub code: &'static str,
    pub display_name: &'static str,
    pub esde_folder: &'static str,
}

const fn system(
    code: &'static str,
    display_name: &'static str,
    esde_folder: &'static str,
) -> System {
    System {
        code,
        display_name,
        esde_folder,
    }
}

/// `SYSTEM_CODES` in `src/types/system.ts`, with the registry's display names and `ESDE_SYSTEM_FOLDERS`.
pub const SYSTEMS: &[System] = &[
    system("nes", "NES", "nes"),
    system("snes", "SNES", "snes"),
    system("vb", "Virtual Boy", "virtualboy"),
    system("n64", "N64", "n64"),
    system("gc", "GameCube", "gc"),
    system("wii", "Wii", "wii"),
    system("wiiu", "Wii U", "wiiu"),
    system("switch", "Switch", "switch"),
    system("gb", "Game Boy", "gb"),
    system("gbc", "Game Boy Color", "gbc"),
    system("gba", "Game Boy Advance", "gba"),
    system("nds", "Nintendo DS", "nds"),
    system("ndsi", "Nintendo DSi", "nds"),
    system("n3ds", "3DS", "n3ds"),
    system("ngp", "Neo Geo Pocket", "ngpc"),
    system("genesis", "Genesis", "genesis"),
    system("sms", "Master System", "mastersystem"),
    system("gg", "Game Gear", "gamegear"),
    system("psx", "PlayStation", "psx"),
    system("ps2", "PS2", "ps2"),
    system("psp", "PSP", "psp"),
    system("lynx", "Lynx", "atarilynx"),
    system("atari2600", "Atari 2600", "atari2600"),
    system("pce", "PC Engine", "pcengine"),
    system("msx", "MSX", "msx"),
    system("ws", "WonderSwan", "wonderswancolor"),
    system("arcade", "Arcade", "arcade"),
];

pub fn find(code: &str) -> Option<&'static System> {
    SYSTEMS.iter().find(|system| system.code == code)
}

pub fn display_name(code: &str) -> &str {
    find(code).map_or(code, |system| system.display_name)
}
