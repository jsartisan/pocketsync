//! ES-DE on a device: the library's covers, screenshots and title screens copied into ES-DE's
//! media folder, and each game's name and favorite flag written into ES-DE's gamelist.xml files.

use std::path::{Path, PathBuf};

use quick_xml::events::Event;
use quick_xml::Reader;
use serde::{Deserialize, Serialize};

use crate::library::Rom;
use crate::libretro::{file_stem, MediaKind};
use crate::media::{media_file_path, MediaRom};
use crate::sync::join_under;

const MEDIA_KINDS: [MediaKind; 3] = [
    MediaKind::Covers,
    MediaKind::Screenshots,
    MediaKind::Titlescreens,
];

/// A device profile's ES-DE section. `mediaPath` is ES-DE's media folder on the device, which
/// holds one folder per system with `covers`, `screenshots` and `titlescreens` inside.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EsdeConfig {
    pub media_path: String,
}

/// A ROM that sits on the device after a sync, under the file name it has there.
pub struct DeviceGame<'a> {
    pub rom: &'a Rom,
    pub folder: &'a str,
    pub file_name: String,
}

/// What a sync gave ES-DE.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EsdeReport {
    pub media_copied: usize,
    pub gamelists_written: usize,
    /// The first failure, such as a gamelist that couldn't be read.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// Where ES-DE reads media and gamelists for this device.
#[derive(Debug, PartialEq)]
pub struct Target {
    media: PathBuf,
    /// Set only when ES-DE on this machine reads the device's ROM folder. Gamelists live in
    /// ES-DE's own data folder, `~/ES-DE/gamelists`, not on the device.
    gamelists: Option<PathBuf>,
}

/// ES-DE on this machine reads the device when its ROMDirectory is the device's ROM folder, as on
/// a Steam Deck or an Android handheld that runs Pocketsync. `home` is ES-DE's `~`, which on
/// Android is shared storage, `/storage/emulated/0`. Then its own settings say where media goes. Otherwise media
/// goes to the profile's folder on the device and gamelists are left alone.
pub fn target(config: &EsdeConfig, mount: &Path, rom_dir: &Path, home: &Path) -> Target {
    let settings = std::fs::read_to_string(home.join("ES-DE/settings/es_settings.xml")).ok();
    let setting = |name: &str| {
        settings
            .as_deref()
            .and_then(|xml| read_setting(xml, name))
            .filter(|value| !value.is_empty())
            .map(|value| expand_home(&value, home))
    };
    // An empty ROMDirectory means ES-DE's default, ~/ROMs, which is where it keeps games on Android.
    let roms = settings
        .as_ref()
        .map(|_| setting("ROMDirectory").unwrap_or_else(|| home.join("ROMs")));
    if roms.is_some_and(|dir| dir == rom_dir) {
        return Target {
            media: setting("MediaDirectory").unwrap_or_else(|| home.join("ES-DE/downloaded_media")),
            gamelists: Some(home.join("ES-DE/gamelists")),
        };
    }
    Target {
        media: join_under(mount, &config.media_path),
        gamelists: None,
    }
}

fn expand_home(value: &str, home: &Path) -> PathBuf {
    match value.strip_prefix('~') {
        Some(rest) => join_under(home, rest),
        None => PathBuf::from(value),
    }
}

/// The value of `<string name="…" value="…" />` in es_settings.xml.
pub fn read_setting(xml: &str, name: &str) -> Option<String> {
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event().ok()? {
            Event::Empty(element) | Event::Start(element) => {
                let mut found = None;
                let mut matches = false;
                for attribute in element.attributes().flatten() {
                    let value = attribute
                        .normalized_value(quick_xml::XmlVersion::Implicit1_0)
                        .ok()?
                        .into_owned();
                    match attribute.key.as_ref() {
                        "name" => matches = value == name,
                        "value" => found = Some(value),
                        _ => {}
                    }
                }
                if matches {
                    return found;
                }
            }
            Event::Eof => return None,
            _ => {}
        }
    }
}

pub fn sync(games: &[DeviceGame], library_root: &Path, target: &Target) -> EsdeReport {
    let mut report = EsdeReport::default();
    let library_media = library_root.join("media");
    for game in games {
        match copy_media(game, &library_media, &target.media) {
            Ok(copied) => report.media_copied += copied,
            Err(err) => {
                report.error.get_or_insert(format!(
                    "Couldn't copy media for {}: {err}",
                    game.rom.display_name
                ));
            }
        }
    }
    let Some(gamelists) = &target.gamelists else {
        return report;
    };
    let mut folders: Vec<&str> = games.iter().map(|game| game.folder).collect();
    folders.sort_unstable();
    folders.dedup();
    for folder in folders {
        let file = gamelists.join(folder).join("gamelist.xml");
        let in_folder: Vec<_> = games.iter().filter(|game| game.folder == folder).collect();
        match update_gamelist(&file, &in_folder) {
            Ok(true) => report.gamelists_written += 1,
            Ok(false) => {}
            Err(err) => {
                report
                    .error
                    .get_or_insert(format!("Couldn't update {}: {err}", file.display()));
            }
        }
    }
    report
}

/// Copies each image the library has for the game, named after the ROM file on the device as
/// ES-DE expects. An image already there at the same size is left alone.
fn copy_media(game: &DeviceGame, library_media: &Path, media: &Path) -> std::io::Result<usize> {
    let rom = MediaRom {
        id: game.rom.id.clone(),
        system: game.rom.system.clone(),
        filename: game.rom.filename.clone(),
        rom_filename: game.rom.rom_filename.clone(),
        display_name: game.rom.display_name.clone(),
        region: game.rom.region.clone(),
    };
    let stem = file_stem(&game.file_name);
    let mut copied = 0;
    for kind in MEDIA_KINDS {
        let source = media_file_path(library_media, &rom, kind);
        let Ok(meta) = crate::storage::metadata(&source) else {
            continue;
        };
        let destination = media
            .join(game.folder)
            .join(kind.folder())
            .join(format!("{stem}.png"));
        if std::fs::metadata(&destination).is_ok_and(|existing| existing.len() == meta.len) {
            continue;
        }
        std::fs::create_dir_all(destination.parent().expect("media file has a folder"))?;
        let mut from = crate::storage::open(&source)?;
        let mut to = std::fs::File::create(&destination)?;
        std::io::copy(&mut from, &mut to)?;
        copied += 1;
    }
    Ok(copied)
}

/// One `<game>` or `<folder>` of a gamelist, its child elements in order.
#[derive(Debug, Clone, PartialEq)]
struct Entry {
    tag: String,
    fields: Vec<(String, String)>,
}

impl Entry {
    fn get(&self, name: &str) -> Option<&str> {
        self.fields
            .iter()
            .find(|(field, _)| field == name)
            .map(|(_, value)| value.as_str())
    }

    fn set(&mut self, name: &str, value: &str) {
        match self.fields.iter_mut().find(|(field, _)| field == name) {
            Some((_, current)) => *current = value.to_string(),
            None => self.fields.push((name.to_string(), value.to_string())),
        }
    }
}

/// Writes the games' names and favorites into the gamelist, keeping every other game and field
/// ES-DE or its scraper wrote. Returns whether the file changed.
fn update_gamelist(file: &Path, games: &[&DeviceGame]) -> Result<bool, String> {
    let current = match std::fs::read_to_string(file) {
        Ok(text) => Some(text),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => None,
        Err(err) => return Err(err.to_string()),
    };
    let mut entries = match &current {
        Some(text) => parse_gamelist(text)?,
        None => Vec::new(),
    };
    for game in games {
        let path = format!("./{}", game.file_name);
        let index = entries
            .iter()
            .position(|entry| entry.tag == "game" && entry.get("path") == Some(path.as_str()))
            .unwrap_or_else(|| {
                entries.push(Entry {
                    tag: "game".into(),
                    fields: vec![("path".into(), path.clone())],
                });
                entries.len() - 1
            });
        let entry = &mut entries[index];
        entry.set("name", &game.rom.display_name);
        if game.rom.favorite == Some(true) {
            entry.set("favorite", "true");
        }
    }
    let text = write_gamelist(&entries);
    if current.as_deref() == Some(text.as_str()) {
        return Ok(false);
    }
    let dir = file.parent().expect("gamelist has a folder");
    std::fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    let partial = dir.join("gamelist.xml.part");
    std::fs::write(&partial, &text).map_err(|err| err.to_string())?;
    std::fs::rename(&partial, file).map_err(|err| err.to_string())?;
    Ok(true)
}

/// Reads a gamelist into its entries. Fails on anything deeper than `gameList > game > field`, so
/// a file this can't round-trip is never rewritten.
fn parse_gamelist(xml: &str) -> Result<Vec<Entry>, String> {
    let mut reader = Reader::from_str(xml);
    let mut entries = Vec::new();
    let mut entry: Option<Entry> = None;
    let mut field: Option<(String, String)> = None;
    let mut depth = 0;
    loop {
        let event = reader.read_event().map_err(|err| err.to_string())?;
        match event {
            Event::Start(element) => {
                depth += 1;
                let name = element.name().as_ref().to_string();
                match depth {
                    1 if name == "gameList" => {}
                    2 => {
                        entry = Some(Entry {
                            tag: name,
                            fields: Vec::new(),
                        })
                    }
                    3 => field = Some((name, String::new())),
                    _ => return Err(format!("unexpected <{name}> in the gamelist")),
                }
            }
            Event::Empty(element) => {
                let name = element.name().as_ref().to_string();
                match (depth, entry.as_mut()) {
                    (0, _) if name == "gameList" => {}
                    (1, _) => entries.push(Entry {
                        tag: name,
                        fields: Vec::new(),
                    }),
                    (2, Some(entry)) => entry.fields.push((name, String::new())),
                    _ => return Err(format!("unexpected <{name}/> in the gamelist")),
                }
            }
            Event::Text(text) => {
                if let Some((_, value)) = field.as_mut() {
                    value.push_str(&text.xml10_content());
                }
            }
            Event::CData(data) => {
                if let Some((_, value)) = field.as_mut() {
                    value.push_str(&data);
                }
            }
            Event::GeneralRef(reference) => {
                if let Some((_, value)) = field.as_mut() {
                    let resolved = match reference.resolve_char_ref() {
                        Ok(Some(ch)) => ch.to_string(),
                        _ => {
                            let raw = format!("&{};", reference.xml10_content());
                            quick_xml::escape::unescape(&raw)
                                .map_err(|err| err.to_string())?
                                .into_owned()
                        }
                    };
                    value.push_str(&resolved);
                }
            }
            Event::End(_) => {
                match depth {
                    3 => {
                        if let (Some(entry), Some(field)) = (entry.as_mut(), field.take()) {
                            entry.fields.push(field);
                        }
                    }
                    2 => entries.extend(entry.take()),
                    _ => {}
                }
                depth -= 1;
            }
            Event::Eof if depth == 0 => return Ok(entries),
            Event::Eof => return Err("the gamelist ends early".into()),
            _ => {}
        }
    }
}

fn write_gamelist(entries: &[Entry]) -> String {
    let mut xml = String::from("<?xml version=\"1.0\"?>\n<gameList>\n");
    for entry in entries {
        xml.push_str(&format!("\t<{}>\n", entry.tag));
        for (name, value) in &entry.fields {
            xml.push_str(&format!(
                "\t\t<{name}>{}</{name}>\n",
                quick_xml::escape::escape(value.as_str())
            ));
        }
        xml.push_str(&format!("\t</{}>\n", entry.tag));
    }
    xml.push_str("</gameList>\n");
    xml
}

#[cfg(test)]
mod tests {
    use super::*;

    const CONFIG: &str = "/Emulation/tools/downloaded_media/";

    fn config() -> EsdeConfig {
        EsdeConfig {
            media_path: CONFIG.into(),
        }
    }

    #[test]
    fn media_goes_to_the_profile_folder_when_es_de_here_reads_another_folder() {
        let home = tempfile::tempdir().unwrap();
        let settings = home.path().join("ES-DE/settings/es_settings.xml");
        std::fs::create_dir_all(settings.parent().unwrap()).unwrap();
        std::fs::write(
            &settings,
            "<?xml version=\"1.0\"?>\n<string name=\"ROMDirectory\" value=\"~/ROMs\" />\n",
        )
        .unwrap();
        let target = target(
            &config(),
            Path::new("/card"),
            Path::new("/card/Emulation/roms"),
            home.path(),
        );
        assert_eq!(
            target,
            Target {
                media: PathBuf::from("/card/Emulation/tools/downloaded_media"),
                gamelists: None
            }
        );
    }

    #[test]
    fn es_de_here_reading_the_device_gets_gamelists_and_its_own_media_folder() {
        let home = tempfile::tempdir().unwrap();
        let settings = home.path().join("ES-DE/settings/es_settings.xml");
        std::fs::create_dir_all(settings.parent().unwrap()).unwrap();
        std::fs::write(
            &settings,
            "<?xml version=\"1.0\"?>\n<bool name=\"ShowHelpPrompts\" value=\"true\" />\n<string name=\"ROMDirectory\" value=\"/card/Emulation/roms/\" />\n<string name=\"MediaDirectory\" value=\"~/media\" />\n",
        )
        .unwrap();
        let target = target(
            &config(),
            Path::new("/card"),
            Path::new("/card/Emulation/roms"),
            home.path(),
        );
        assert_eq!(
            target,
            Target {
                media: home.path().join("media"),
                gamelists: Some(home.path().join("ES-DE/gamelists")),
            }
        );
    }

    #[test]
    fn a_gamelist_round_trips_with_every_field_and_escape() {
        let xml = "<?xml version=\"1.0\"?>\n<gameList>\n\t<game>\n\t\t<path>./Tom &amp; Jerry.gb</path>\n\t\t<name>Tom &amp; Jerry</name>\n\t\t<desc>Cat &lt;3 mouse&#33;</desc>\n\t\t<kidgame/>\n\t</game>\n\t<folder>\n\t\t<path>./Multi</path>\n\t</folder>\n</gameList>\n";
        let entries = parse_gamelist(xml).unwrap();
        assert_eq!(entries[0].get("path"), Some("./Tom & Jerry.gb"));
        assert_eq!(entries[0].get("desc"), Some("Cat <3 mouse!"));
        assert_eq!(entries[0].get("kidgame"), Some(""));
        assert_eq!(entries[1].tag, "folder");
        assert_eq!(parse_gamelist(&write_gamelist(&entries)).unwrap(), entries);
    }

    #[test]
    fn a_gamelist_it_cannot_round_trip_is_refused() {
        let xml = "<gameList><game><path>./a.gb</path><extra><nested/></extra></game></gameList>";
        assert!(parse_gamelist(xml).is_err());
        assert!(parse_gamelist("<gameList><game><path>./a").is_err());
    }
}
