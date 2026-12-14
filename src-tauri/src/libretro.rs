//! Box art, screenshots and title screens from libretro-thumbnails, matched to ROMs by name.

use std::collections::{BTreeSet, HashMap, HashSet};
use std::path::Path;

/// The image kinds the library keeps, named after ES-DE's downloaded_media folders.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MediaKind {
    Covers,
    Screenshots,
    Titlescreens,
}

impl MediaKind {
    pub const ALL: [MediaKind; 3] = [Self::Covers, Self::Screenshots, Self::Titlescreens];

    pub fn folder(self) -> &'static str {
        match self {
            Self::Covers => "covers",
            Self::Screenshots => "screenshots",
            Self::Titlescreens => "titlescreens",
        }
    }

    fn libretro_folder(self) -> &'static str {
        match self {
            Self::Covers => "Named_Boxarts",
            Self::Screenshots => "Named_Snaps",
            Self::Titlescreens => "Named_Titles",
        }
    }
}

pub const BOXART_FOLDER: &str = "Named_Boxarts";

/// libretro-thumbnails playlists that may hold a system's games, best first. Each is a GitHub
/// repo under github.com/libretro-thumbnails, named after the playlist with spaces as `_`.
pub fn playlists(system: &str) -> &'static [&'static str] {
    match system {
        "nes" => &["Nintendo - Nintendo Entertainment System"],
        "snes" => &["Nintendo - Super Nintendo Entertainment System"],
        "vb" => &["Nintendo - Virtual Boy"],
        "n64" => &["Nintendo - Nintendo 64"],
        "gc" => &["Nintendo - GameCube"],
        "wii" => &["Nintendo - Wii"],
        "wiiu" => &["Nintendo - Wii U"],
        "gb" => &["Nintendo - Game Boy"],
        "gbc" => &["Nintendo - Game Boy Color"],
        "gba" => &["Nintendo - Game Boy Advance"],
        "nds" => &["Nintendo - Nintendo DS"],
        "ndsi" => &["Nintendo - Nintendo DSi", "Nintendo - Nintendo DS"],
        "n3ds" => &["Nintendo - Nintendo 3DS"],
        "ngp" => &["SNK - Neo Geo Pocket Color", "SNK - Neo Geo Pocket"],
        "genesis" => &["Sega - Mega Drive - Genesis"],
        "sms" => &["Sega - Master System - Mark III"],
        "gg" => &["Sega - Game Gear"],
        "psx" => &["Sony - PlayStation"],
        "ps2" => &["Sony - PlayStation 2"],
        "psp" => &["Sony - PlayStation Portable"],
        "lynx" => &["Atari - Lynx"],
        "atari2600" => &["Atari - 2600"],
        "pce" => &["NEC - PC Engine - TurboGrafx 16"],
        "msx" => &["Microsoft - MSX", "Microsoft - MSX2"],
        "ws" => &["Bandai - WonderSwan Color", "Bandai - WonderSwan"],
        "arcade" => &["MAME", "FBNeo - Arcade Games"],
        // libretro-thumbnails has no Switch playlist.
        _ => &[],
    }
}

pub fn playlist_repo(playlist: &str) -> String {
    playlist.replace(' ', "_")
}

/// libretro names thumbnails after the game, with characters that are unsafe in file names as `_`.
pub fn thumbnail_name(game_name: &str) -> String {
    game_name
        .chars()
        .map(|c| match c {
            '&' | '*' | '/' | ':' | '`' | '<' | '>' | '?' | '\\' | '|' | '"' => '_',
            c => c,
        })
        .collect()
}

/// `encodeURIComponent`: everything but `A-Z a-z 0-9 - _ . ! ~ * ' ( )` is percent-encoded.
pub fn encode_uri_component(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for byte in text.bytes() {
        if byte.is_ascii_alphanumeric() || b"-_.!~*'()".contains(&byte) {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

pub fn thumbnail_url(playlist: &str, kind: MediaKind, name: &str) -> String {
    format!(
        "https://raw.githubusercontent.com/libretro-thumbnails/{}/master/{}/{}.png",
        playlist_repo(playlist),
        kind.libretro_folder(),
        encode_uri_component(name)
    )
}

pub fn tree_url(playlist: &str, tree: &str) -> String {
    format!(
        "https://api.github.com/repos/libretro-thumbnails/{}/git/trees/{tree}",
        playlist_repo(playlist)
    )
}

/// The ROM fields thumbnail matching reads.
pub struct RomNames<'a> {
    pub filename: &'a str,
    pub rom_filename: &'a str,
    pub display_name: &'a str,
    pub region: &'a str,
}

/// `path.parse(name).name`: the file name without its last extension.
pub fn file_stem(name: &str) -> String {
    Path::new(name)
        .file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_default()
}

/// Names libretro might file this ROM under, most specific first.
pub fn candidate_names(rom: &RomNames) -> Vec<String> {
    let mut seen = HashSet::new();
    [
        file_stem(rom.filename),
        file_stem(rom.rom_filename),
        rom.display_name.to_string(),
    ]
    .iter()
    .map(|name| thumbnail_name(name))
    .filter(|name| seen.insert(name.clone()))
    .collect()
}

fn strip_tags(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    let mut closing: Option<char> = None;
    for c in name.chars() {
        match (closing, c) {
            (None, '(') => closing = Some(')'),
            (None, '[') => closing = Some(']'),
            (Some(end), c) if c == end => {
                closing = None;
                out.push(' ');
            }
            (Some(_), _) => {}
            (None, c) => out.push(c),
        }
    }
    if closing.is_some() {
        // An unclosed tag isn't a tag: keep the text as the TS regex would.
        return name.to_string();
    }
    out
}

/// Lowercase, tags and punctuation dropped, a trailing ", The" moved away: "zelda" for "Legend of Zelda, The (USA)".
pub fn normalize_title(name: &str) -> String {
    let lowered = strip_tags(name).to_lowercase().replace(['&', '_'], " and ");
    let mut words = lowered.as_str();
    let trimmed = words.trim_start();
    if let Some(rest) = trimmed.strip_prefix("the") {
        if rest.starts_with(char::is_whitespace) {
            words = rest;
        }
    }
    let mut text = words.to_string();
    while let Some(at) = find_comma_the(&text) {
        text.replace_range(at.0..at.1, " ");
    }
    text.chars().filter(char::is_ascii_alphanumeric).collect()
}

/// The span of `,\s*the\b` in `text`.
fn find_comma_the(text: &str) -> Option<(usize, usize)> {
    let bytes = text.as_bytes();
    for (start, _) in text.match_indices(',') {
        let mut end = start + 1;
        while end < bytes.len() && bytes[end].is_ascii_whitespace() {
            end += 1;
        }
        if text[end..].starts_with("the") {
            let after = end + 3;
            let boundary = bytes
                .get(after)
                .is_none_or(|b| !(b.is_ascii_alphanumeric() || *b == b'_'));
            if boundary {
                return Some((start, after));
            }
        }
    }
    None
}

const UNWANTED_TAGS: &[&str] = &["beta", "proto", "demo", "sample", "kiosk", "pirate", "hack"];
const REGION_ORDER: &[&str] = &["USA", "World", "Europe", "Japan"];

fn has_unwanted_tag(name: &str) -> bool {
    let lowered = name.to_lowercase();
    lowered.match_indices('(').any(|(at, _)| {
        let inside = &lowered[at + 1..];
        inside.contains(')') && UNWANTED_TAGS.iter().any(|tag| inside.starts_with(tag))
    })
}

fn rank_name(name: &str, region: &str) -> usize {
    let mut rank = if has_unwanted_tag(name) { 100 } else { 0 };
    let region_tags = name
        .find('(')
        .and_then(|start| {
            let rest = &name[start + 1..];
            rest.find(')').map(|end| &rest[..end])
        })
        .unwrap_or("");
    if region != "Unknown" && region_tags.contains(region) {
        return rank;
    }
    let order = REGION_ORDER
        .iter()
        .position(|r| region_tags.contains(r))
        .unwrap_or(REGION_ORDER.len());
    rank += 1 + order;
    rank
}

#[derive(Default)]
pub struct ThumbnailIndex {
    names: BTreeSet<String>,
    by_title: HashMap<String, Vec<String>>,
}

impl ThumbnailIndex {
    pub fn new(names: impl IntoIterator<Item = String>) -> Self {
        let mut index = Self::default();
        for name in names {
            let key = normalize_title(&name);
            if !key.is_empty() {
                index.by_title.entry(key).or_default().push(name.clone());
            }
            index.names.insert(name);
        }
        index
    }

    /// The thumbnail name for a ROM: an exact file-name match, else the best same-title entry.
    pub fn find(&self, rom: &RomNames) -> Option<String> {
        let candidates = candidate_names(rom);
        if let Some(name) = candidates.iter().find(|name| self.names.contains(*name)) {
            return Some(name.clone());
        }
        candidates.iter().find_map(|name| {
            let matches = self.by_title.get(&normalize_title(name))?;
            let mut sorted = matches.clone();
            sorted.sort_by_key(|candidate| rank_name(candidate, rom.region));
            sorted.into_iter().next()
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rom<'a>(filename: &'a str, display_name: &'a str, region: &'a str) -> RomNames<'a> {
        RomNames {
            filename,
            rom_filename: filename,
            display_name,
            region,
        }
    }

    fn index() -> ThumbnailIndex {
        ThumbnailIndex::new(
            [
                "Legend of Zelda, The - A Link to the Past (USA)",
                "Legend of Zelda, The - Kamigami no Triforce (Japan)",
                "Super Mario World (USA)",
                "Super Mario World (Europe) (Rev 1)",
                "Super Mario World (Japan) (Beta)",
                "Pokemon - Red Version (USA, Europe) (SGB Enhanced)",
                "Mario _ Luigi - Superstar Saga (USA)",
            ]
            .map(String::from),
        )
    }

    #[test]
    fn uses_the_exact_no_intro_name_when_the_rom_file_has_it() {
        assert_eq!(
            index().find(&rom(
                "Super Mario World (Europe) (Rev 1).sfc",
                "x",
                "Unknown"
            )),
            Some("Super Mario World (Europe) (Rev 1)".into())
        );
    }

    #[test]
    fn matches_a_renamed_file_by_title_and_prefers_the_rom_region() {
        assert_eq!(
            index().find(&rom("super mario world.zip", "Super Mario World", "Europe")),
            Some("Super Mario World (Europe) (Rev 1)".into())
        );
    }

    #[test]
    fn prefers_usa_then_world_and_skips_betas_when_the_region_is_unknown() {
        assert_eq!(
            index().find(&rom("smw.sfc", "Super Mario World", "Unknown")),
            Some("Super Mario World (USA)".into())
        );
    }

    #[test]
    fn matches_a_leading_the_against_libretros_trailing_comma_the() {
        assert_eq!(
            index().find(&rom(
                "The Legend of Zelda - A Link to the Past.sfc",
                "x",
                "USA"
            )),
            Some("Legend of Zelda, The - A Link to the Past (USA)".into())
        );
    }

    #[test]
    fn matches_names_with_characters_libretro_replaces() {
        assert_eq!(
            index().find(&rom("a.gba", "Mario & Luigi - Superstar Saga", "Unknown")),
            Some("Mario _ Luigi - Superstar Saga (USA)".into())
        );
    }

    #[test]
    fn returns_none_when_no_title_matches() {
        assert_eq!(
            index().find(&rom("Unknown Homebrew.gb", "Unknown Homebrew", "Unknown")),
            None
        );
    }

    #[test]
    fn replaces_the_characters_libretro_forbids() {
        assert_eq!(
            thumbnail_name("Q*bert: \"Arcade\" <1/2>?"),
            "Q_bert_ _Arcade_ _1_2__"
        );
    }

    #[test]
    fn points_at_the_playlist_repo_with_spaces_as_underscores() {
        assert_eq!(
            thumbnail_url("Nintendo - Game Boy", MediaKind::Titlescreens, "Tetris (World)"),
            "https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Game_Boy/master/Named_Titles/Tetris%20(World).png"
        );
    }

    #[test]
    fn switch_has_no_playlist() {
        assert!(playlists("switch").is_empty());
    }
}
