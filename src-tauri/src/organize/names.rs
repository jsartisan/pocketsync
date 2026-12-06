//! Tidies a ROM filename toward No-Intro style without losing what its tags say.

use std::sync::OnceLock;

use regex::Regex;

use crate::rom_names::{region_in_text, UNKNOWN_REGION};

/// GoodTools and scene region codes, spelled out the way No-Intro writes them.
const SHORT_REGIONS: &[(&str, &str)] = &[
    ("U", "USA"),
    ("US", "USA"),
    ("E", "Europe"),
    ("EUR", "Europe"),
    ("J", "Japan"),
    ("JP", "Japan"),
    ("JPN", "Japan"),
    ("W", "World"),
    ("UE", "USA, Europe"),
    ("JU", "Japan, USA"),
    ("JUE", "Japan, USA, Europe"),
    ("K", "Korea"),
    ("KR", "Korea"),
];

enum Tag<'a> {
    Paren(&'a str),
    Bracket(&'a str),
}

fn tag_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| Regex::new(r"\(([^)]*)\)|\[([^\]]*)\]").unwrap())
}

fn spelled_out(region: &str) -> String {
    SHORT_REGIONS
        .iter()
        .find(|(code, _)| code.eq_ignore_ascii_case(region.trim()))
        .map_or_else(|| region.trim().to_string(), |(_, long)| long.to_string())
}

/// `Pokemon_Emerald_(U)_[!].gba` becomes `Pokemon Emerald (USA).gba`: underscores become spaces,
/// the region moves right after the title and is spelled out, and `[!]` is dropped. Every other
/// tag stays, so revisions, discs and translations keep their own names.
pub fn tidy_filename(filename: &str) -> String {
    let (stem, ext) = match filename.rsplit_once('.') {
        Some((stem, ext)) if !stem.is_empty() => (stem, Some(ext)),
        _ => (filename, None),
    };
    let stem = stem.replace('_', " ");
    let mut region = None;
    let mut tags = Vec::new();
    for captures in tag_pattern().captures_iter(&stem) {
        let tag = match (captures.get(1), captures.get(2)) {
            (Some(text), _) => Tag::Paren(text.as_str()),
            (_, Some(text)) => Tag::Bracket(text.as_str()),
            _ => continue,
        };
        let text = match tag {
            Tag::Paren(text) | Tag::Bracket(text) => text,
        };
        if region.is_none() && region_in_text(text) != UNKNOWN_REGION {
            region = Some(spelled_out(text));
            continue;
        }
        if text == "!" {
            continue;
        }
        tags.push(tag);
    }
    let title = tag_pattern().replace_all(&stem, " ");
    let title = title.split_whitespace().collect::<Vec<_>>().join(" ");
    if title.is_empty() {
        return filename.to_string();
    }

    let mut name = title;
    if let Some(region) = region {
        name.push_str(&format!(" ({region})"));
    }
    for tag in tags {
        match tag {
            Tag::Paren(text) => name.push_str(&format!(" ({text})")),
            Tag::Bracket(text) => name.push_str(&format!(" [{text}]")),
        }
    }
    match ext {
        Some(ext) => format!("{name}.{ext}"),
        None => name,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tidies_names_and_keeps_tags_that_tell_files_apart() {
        let cases = [
            ("Pokemon_Emerald_(U)_[!].gba", "Pokemon Emerald (USA).gba"),
            (
                "Pokemon_Emerald_(U)_[f1].gba",
                "Pokemon Emerald (USA) [f1].gba",
            ),
            ("Zelda (Rev 1) (E).sfc", "Zelda (Europe) (Rev 1).sfc"),
            ("Sonic [JUE].md", "Sonic (Japan, USA, Europe).md"),
            (
                "GoldenEye 007 (USA, Europe).z64",
                "GoldenEye 007 (USA, Europe).z64",
            ),
            (
                "Final Fantasy (J) [T+Eng].nes",
                "Final Fantasy (Japan) [T+Eng].nes",
            ),
            (
                "Super Mario Bros. (World) (Rev 1).nes",
                "Super Mario Bros. (World) (Rev 1).nes",
            ),
            ("sonic2.md", "sonic2.md"),
            ("(USA).nes", "(USA).nes"),
            ("noext", "noext"),
        ];
        for (before, after) in cases {
            assert_eq!(tidy_filename(before), after, "{before}");
        }
    }
}
