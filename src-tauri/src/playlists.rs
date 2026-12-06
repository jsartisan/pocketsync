//! `.m3u` playlists for multi-disc games on a device, so the emulator opens one entry and swaps
//! discs from it instead of listing each disc as its own game.

use std::collections::BTreeMap;
use std::path::Path;
use std::sync::OnceLock;

use regex::Regex;
use serde::Serialize;

use crate::esde::DeviceGame;
use crate::profiles::DeviceProfile;

/// What a sync wrote for multi-disc games.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistReport {
    pub written: usize,
    /// The first playlist that couldn't be written.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

fn disc_tag() -> &'static Regex {
    static TAG: OnceLock<Regex> = OnceLock::new();
    TAG.get_or_init(|| Regex::new(r"(?i)\s*\((?:disc|disk|cd)\s*(\d+)(?:\s*of\s*\d+)?\)").unwrap())
}

/// The disc number tagged in a file name, as in `Game (USA) (Disc 2).chd`.
pub fn disc_number(file_name: &str) -> Option<u32> {
    disc_tag().captures(file_name)?[1].parse().ok()
}

/// The playlist name for a disc: its file name without the disc tag or extension.
fn playlist_stem(file_name: &str) -> String {
    let stem = Path::new(file_name)
        .file_stem()
        .map_or(file_name.into(), |stem| stem.to_string_lossy());
    let stem = disc_tag().replace(&stem, "");
    stem.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Writes `<Game>.m3u` beside the discs of each game with two or more on the device, in the
/// system folders whose profile mapping takes `.m3u`. Returns `None` when no game has several discs.
pub fn write(
    games: &[DeviceGame],
    rom_dir: &Path,
    profile: &DeviceProfile,
) -> Option<PlaylistReport> {
    let mut groups: BTreeMap<(&str, String), BTreeMap<u32, &str>> = BTreeMap::new();
    for game in games {
        let takes_m3u = profile
            .system_mappings
            .get(&game.rom.system)
            .is_some_and(|mapping| mapping.supported_formats.iter().any(|f| f == ".m3u"));
        if !takes_m3u {
            continue;
        }
        let Some(disc) = disc_number(&game.file_name) else {
            continue;
        };
        groups
            .entry((game.folder, playlist_stem(&game.file_name)))
            .or_default()
            .insert(disc, &game.file_name);
    }

    let mut report = None;
    for ((folder, stem), discs) in groups {
        if discs.len() < 2 {
            continue;
        }
        let report = report.get_or_insert_with(PlaylistReport::default);
        let contents: String = discs.values().map(|name| format!("{name}\n")).collect();
        let file = crate::sync::join_under(rom_dir, folder).join(format!("{stem}.m3u"));
        if std::fs::read_to_string(&file).is_ok_and(|current| current == contents) {
            continue;
        }
        match std::fs::write(&file, contents) {
            Ok(()) => report.written += 1,
            Err(err) => {
                report
                    .error
                    .get_or_insert_with(|| format!("Failed to write {}: {err}", file.display()));
            }
        }
    }
    report
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_disc_tags_no_intro_and_redump_use() {
        assert_eq!(disc_number("Final Fantasy VII (USA) (Disc 2).chd"), Some(2));
        assert_eq!(
            disc_number("Metal Gear Solid (USA) (Disc 1) (v1.1).chd"),
            Some(1)
        );
        assert_eq!(disc_number("Riven (CD 3 of 5).chd"), Some(3));
        assert_eq!(disc_number("Discworld (USA).chd"), None);
        assert_eq!(
            playlist_stem("Metal Gear Solid (USA) (Disc 1) (v1.1).chd"),
            "Metal Gear Solid (USA) (v1.1)"
        );
    }
}
