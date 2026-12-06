use super::vdf::{self, VdfMap, VdfValue};

/// Marks the shortcuts Pocketsync owns, so a rerun replaces them and leaves the user's own alone.
pub const POCKETSYNC_TAG: &str = "Pocketsync";

#[derive(Debug, Clone, PartialEq)]
pub struct SteamShortcut {
    pub app_name: String,
    /// Stored quoted, as Steam does, because the app id is derived from it.
    pub exe: String,
    pub start_dir: String,
    pub launch_options: String,
    pub icon: Option<String>,
}

/// The id Steam gives a non-Steam shortcut: CRC32 of exe + name with the top bit set. Grid art is
/// named after this unsigned value, and shortcuts.vdf stores the same bits as a signed int.
pub fn shortcut_app_id(exe: &str, app_name: &str) -> u32 {
    crc32fast::hash(format!("{exe}{app_name}").as_bytes()) | 0x8000_0000
}

fn is_ours(entry: &VdfMap) -> bool {
    matches!(vdf::get(entry, "tags"), Some(VdfValue::Map(tags))
        if tags.iter().any(|(_, tag)| *tag == VdfValue::Str(POCKETSYNC_TAG.into())))
}

fn to_entry(shortcut: &SteamShortcut) -> VdfMap {
    let text = |value: &str| VdfValue::Str(value.to_string());
    vec![
        (
            "appid".into(),
            VdfValue::Int(shortcut_app_id(&shortcut.exe, &shortcut.app_name) as i32),
        ),
        ("AppName".into(), text(&shortcut.app_name)),
        ("Exe".into(), text(&shortcut.exe)),
        ("StartDir".into(), text(&shortcut.start_dir)),
        ("icon".into(), text(shortcut.icon.as_deref().unwrap_or(""))),
        ("ShortcutPath".into(), text("")),
        ("LaunchOptions".into(), text(&shortcut.launch_options)),
        ("IsHidden".into(), VdfValue::Int(0)),
        ("AllowDesktopConfig".into(), VdfValue::Int(1)),
        ("AllowOverlay".into(), VdfValue::Int(1)),
        ("OpenVR".into(), VdfValue::Int(0)),
        ("Devkit".into(), VdfValue::Int(0)),
        ("DevkitGameID".into(), text("")),
        ("DevkitOverrideAppID".into(), VdfValue::Int(0)),
        ("LastPlayTime".into(), VdfValue::Int(0)),
        ("FlatpakAppID".into(), text("")),
        (
            "tags".into(),
            VdfValue::Map(vec![("0".into(), text(POCKETSYNC_TAG))]),
        ),
    ]
}

/// Replaces Pocketsync's shortcuts in a shortcuts.vdf, keeping every other entry in order.
pub fn merge_shortcuts(
    current: Option<&[u8]>,
    shortcuts: &[SteamShortcut],
) -> Result<Vec<u8>, String> {
    let parsed = current.map(vdf::parse).transpose()?.unwrap_or_default();
    let existing = match vdf::get(&parsed, "shortcuts") {
        Some(VdfValue::Map(entries)) => entries.clone(),
        _ => VdfMap::new(),
    };
    let kept = existing.into_iter().filter_map(|(_, entry)| match entry {
        VdfValue::Map(entry) if !is_ours(&entry) => Some(entry),
        _ => None,
    });
    let all = kept
        .chain(shortcuts.iter().map(to_entry))
        .enumerate()
        .map(|(index, entry)| (index.to_string(), VdfValue::Map(entry)))
        .collect();
    Ok(vdf::serialize(&vec![(
        "shortcuts".into(),
        VdfValue::Map(all),
    )]))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game(name: &str) -> SteamShortcut {
        SteamShortcut {
            app_name: name.into(),
            exe: "\"flatpak\"".into(),
            start_dir: "\"/home/deck\"".into(),
            launch_options: "run org.libretro.RetroArch -L \"core.so\" \"rom.sfc\"".into(),
            icon: None,
        }
    }

    fn entries(data: &[u8]) -> Vec<VdfMap> {
        let parsed = vdf::parse(data).unwrap();
        let Some(VdfValue::Map(shortcuts)) = vdf::get(&parsed, "shortcuts") else {
            panic!("no shortcuts map");
        };
        shortcuts
            .iter()
            .map(|(_, entry)| match entry {
                VdfValue::Map(entry) => entry.clone(),
                _ => panic!("entry is not a map"),
            })
            .collect()
    }

    fn user_shortcut_file() -> Vec<u8> {
        let firefox = vec![
            ("appid".to_string(), VdfValue::Int(-123_456_789)),
            ("AppName".into(), VdfValue::Str("Firefox".into())),
            ("Exe".into(), VdfValue::Str("\"/usr/bin/firefox\"".into())),
            (
                "tags".into(),
                VdfValue::Map(vec![("0".into(), VdfValue::Str("Browsers".into()))]),
            ),
        ];
        vdf::serialize(&vec![(
            "shortcuts".into(),
            VdfValue::Map(vec![("0".into(), VdfValue::Map(firefox))]),
        )])
    }

    #[test]
    fn app_id_has_the_top_bit_set_and_is_stored_as_the_same_signed_bits() {
        let shortcut = game("Super Metroid");
        let id = shortcut_app_id(&shortcut.exe, &shortcut.app_name);
        assert!(id >= 0x8000_0000);
        let stored = entries(&merge_shortcuts(None, &[shortcut]).unwrap());
        assert_eq!(
            vdf::get(&stored[0], "appid"),
            Some(&VdfValue::Int(id as i32))
        );
    }

    #[test]
    fn keeps_the_users_own_shortcuts_and_replaces_pocketsyncs_on_a_rerun() {
        let current = user_shortcut_file();
        let once =
            merge_shortcuts(Some(&current), &[game("Super Metroid"), game("Zelda")]).unwrap();
        let twice = merge_shortcuts(Some(&once), &[game("Super Metroid")]).unwrap();
        let names: Vec<_> = entries(&twice)
            .iter()
            .map(|entry| vdf::get(entry, "AppName").cloned())
            .collect();
        assert_eq!(
            names,
            [
                Some(VdfValue::Str("Firefox".into())),
                Some(VdfValue::Str("Super Metroid".into()))
            ]
        );
        assert_eq!(
            vdf::get(&entries(&twice)[1], "tags"),
            Some(&VdfValue::Map(vec![(
                "0".into(),
                VdfValue::Str(POCKETSYNC_TAG.into())
            )]))
        );
        assert_eq!(
            merge_shortcuts(Some(&twice), &[game("Super Metroid")]).unwrap(),
            twice
        );
    }
}
