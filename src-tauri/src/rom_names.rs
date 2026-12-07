use std::sync::OnceLock;

use regex::Regex;

/// Region codes found in ROM filenames, in the order they are matched.
const REGION_CODES: &[(&str, &str)] = &[
    ("USA", "USA"),
    ("US", "USA"),
    ("U", "USA"),
    ("NTSC-U", "USA"),
    ("North America", "USA"),
    ("NA", "USA"),
    ("EUR", "Europe"),
    ("Europe", "Europe"),
    ("E", "Europe"),
    ("PAL", "Europe"),
    ("UK", "Europe"),
    ("Germany", "Europe"),
    ("France", "Europe"),
    ("Spain", "Europe"),
    ("Italy", "Europe"),
    ("Sweden", "Europe"),
    ("Netherlands", "Europe"),
    ("Norway", "Europe"),
    ("Denmark", "Europe"),
    ("Portugal", "Europe"),
    ("Poland", "Europe"),
    ("Finland", "Europe"),
    ("JPN", "Japan"),
    ("Japan", "Japan"),
    ("J", "Japan"),
    ("NTSC-J", "Japan"),
    ("JP", "Japan"),
    ("World", "World"),
    ("W", "World"),
    ("International", "World"),
    ("UE", "World"),
    ("JU", "World"),
    ("JUE", "World"),
    ("Asia", "Asia"),
    ("Korea", "Korea"),
    ("KR", "Korea"),
    ("China", "China"),
    ("CH", "China"),
    ("Australia", "Australia"),
    ("AU", "Australia"),
    ("Brazil", "Brazil"),
    ("BR", "Brazil"),
    ("Canada", "Canada"),
    ("CA", "Canada"),
];

const PRIORITY: &[&str] = &["USA", "US", "U", "Europe", "EUR", "E", "Japan", "JPN", "J"];

pub const UNKNOWN_REGION: &str = "Unknown";

struct Patterns {
    extension: Regex,
    parentheses: Regex,
    brackets: Regex,
    separators: Regex,
    spaces: Regex,
    version: Regex,
    word: Regex,
}

fn patterns() -> &'static Patterns {
    static PATTERNS: OnceLock<Patterns> = OnceLock::new();
    PATTERNS.get_or_init(|| Patterns {
        extension: Regex::new(r"(?i)(\.nkit)?\.[^/.]+$").unwrap(),
        parentheses: Regex::new(r"\(([^)]*)\)").unwrap(),
        brackets: Regex::new(r"\[([^\]]*)\]").unwrap(),
        separators: Regex::new(r"[_-]").unwrap(),
        spaces: Regex::new(r"\s+").unwrap(),
        version: Regex::new(r"(?i)\s+v\d+(\.\d+)*$").unwrap(),
        word: Regex::new(r"(?-u:\w)\S*").unwrap(),
    })
}

fn without_extension(filename: &str) -> &str {
    patterns()
        .extension
        .find(filename)
        .map_or(filename, |ext| &filename[..ext.start()])
}

/// The region tagged in a ROM filename, `(USA)` first and then `[USA]`, or "Unknown".
pub fn region_from_filename(filename: &str) -> &'static str {
    let name = without_extension(filename);
    let p = patterns();
    [&p.parentheses, &p.brackets]
        .into_iter()
        .flat_map(|pattern| pattern.captures_iter(name))
        .map(|captures| captures.get(1).map_or("", |m| m.as_str()))
        .filter(|content| !content.is_empty())
        .map(region_in_text)
        .find(|&region| region != UNKNOWN_REGION)
        .unwrap_or(UNKNOWN_REGION)
}

pub(crate) fn region_in_text(text: &str) -> &'static str {
    let text = text.trim();
    if let Some(&(_, region)) = REGION_CODES.iter().find(|(code, _)| *code == text) {
        return region;
    }
    let upper = text.to_uppercase();
    if let Some(&(_, region)) = REGION_CODES
        .iter()
        .find(|(code, _)| code.to_uppercase() == upper)
    {
        return region;
    }
    if !text.contains(',') {
        return UNKNOWN_REGION;
    }
    let parts: Vec<&str> = text.split(',').map(str::trim).collect();
    for priority in PRIORITY {
        if let Some(part) = parts
            .iter()
            .find(|part| part.to_uppercase() == priority.to_uppercase())
        {
            return region_in_text(part);
        }
    }
    parts
        .iter()
        .map(|part| region_in_text(part))
        .find(|&region| region != UNKNOWN_REGION)
        .unwrap_or(UNKNOWN_REGION)
}

/// A title from a ROM filename with its tags, separators and extension removed, in title case.
pub fn clean_display_name(filename: &str) -> String {
    let p = patterns();
    let name = without_extension(filename);
    let name = p.parentheses.replace_all(name, "");
    let name = p.brackets.replace_all(&name, "");
    let name = p.separators.replace_all(&name, " ");
    let name = p.spaces.replace_all(&name, " ");
    let name = p.version.replace(name.trim(), "");
    p.word
        .replace_all(&name, |captures: &regex::Captures| {
            let word = &captures[0];
            let mut chars = word.chars();
            let first = chars.next().map(|c| c.to_uppercase().collect::<String>());
            format!(
                "{}{}",
                first.unwrap_or_default(),
                chars.as_str().to_lowercase()
            )
        })
        .into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_regions_in_tags_only() {
        let cases = [
            ("Chrono Trigger (USA).sfc", "USA"),
            ("Super Mario World (Japan) [T+Eng1.0].sfc", "Japan"),
            ("Pokemon_Emerald_(U)_[f1].gba", "USA"),
            ("GoldenEye 007 (USA, Europe).z64", "USA"),
            ("arkretrn.zip", "Unknown"),
            ("btlkroad.zip", "Unknown"),
            ("buckrog.zip", "Unknown"),
            ("earthjkr.zip", "Unknown"),
            ("Super Mario Bros (Korea).nes", "Korea"),
            ("Sonic [KR].md", "Korea"),
            ("Game (USA, Korea).rom", "USA"),
            ("FIFA 98 (Sweden).iso", "Europe"),
            ("Rally (Norway).bin", "Europe"),
            ("Adventure (Netherlands).rom", "Europe"),
            ("Racing Game (Denmark).rom", "Europe"),
            ("Football (Portugal).iso", "Europe"),
            ("Puzzle Game (Poland).rom", "Europe"),
            ("Strategy (Finland).rom", "Europe"),
            (
                "Shadowgate (U) [!] [T-BR] [T-Zafarion G-Nenhum] [A-2015].nes",
                "USA",
            ),
            ("Game [T-BR].rom", "Unknown"),
            ("Final Fantasy (J) [T-Eng].nes", "Japan"),
            ("Castlevania [T-FR] [T-Spanish].nes", "Unknown"),
            ("Batman - The Video Game (PT-BR).zip", "Unknown"),
            ("Battle City (PT-BR).zip", "Unknown"),
            ("Battletoads (PT-BR).zip", "Unknown"),
            ("Game (EN-US).rom", "Unknown"),
        ];
        for (filename, expected) in cases {
            assert_eq!(region_from_filename(filename), expected, "{filename}");
        }
    }

    #[test]
    fn cleans_display_names() {
        let cases = [
            ("Super Mario Bros (USA).nes", "Super Mario Bros"),
            ("Sonic_the_Hedgehog_2_(World).md", "Sonic The Hedgehog 2"),
            ("Final Fantasy VII (USA) (Disc 1).pbp", "Final Fantasy Vii"),
            (
                "Legend of Zelda, The - Ocarina of Time (USA) (v1.2).n64",
                "Legend Of Zelda, The Ocarina Of Time",
            ),
            (
                "Street Fighter II - Champion Edition (USA).gen",
                "Street Fighter Ii Champion Edition",
            ),
            ("CONTRA (USA).nes", "Contra"),
            ("super metroid (USA).smc", "Super Metroid"),
            ("CaStLeVaNiA (USA).nes", "Castlevania"),
            ("Tetris (World) [!].gb", "Tetris"),
            ("Mega Man X [h1].smc", "Mega Man X"),
            ("Donkey Kong Country [T+Fre].smc", "Donkey Kong Country"),
            (
                "street-fighter-alpha-3 (USA).cps2",
                "Street Fighter Alpha 3",
            ),
            ("double_dragon__ii (USA).nes", "Double Dragon Ii"),
            (
                "Metal Gear Solid (USA) (Disc 1) (v1.1).bin",
                "Metal Gear Solid",
            ),
            (
                "F-Zero - Maximum Velocity (USA).gba",
                "F Zero Maximum Velocity",
            ),
            ("Pac-Man (USA).nes", "Pac Man"),
            (
                "Final Fantasy VIII (USA) (Disc 2).bin",
                "Final Fantasy Viii",
            ),
            ("Xenogears (USA) (Disc 1).bin", "Xenogears"),
            (
                "R-Type III - The Third Lightning (USA).smc",
                "R Type Iii The Third Lightning",
            ),
            ("007 - GoldenEye (USA).n64", "007 Goldeneye"),
            ("Luigi's Mansion (USA).nkit.iso", "Luigi's Mansion"),
            ("Super Mario Galaxy v1.0.0.nsp", "Super Mario Galaxy"),
            ("Mega Man V.gb", "Mega Man V"),
        ];
        for (filename, expected) in cases {
            assert_eq!(clean_display_name(filename), expected, "{filename}");
        }
    }
}
