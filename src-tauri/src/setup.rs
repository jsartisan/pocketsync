//! What the "Set up this device" wizard reads and writes beyond installing emulators and games.

use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::{esde, installs};

/// The face button that confirms in menus: the bottom one (Xbox layout) or the right one
/// (Nintendo layout).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AcceptButton {
    South,
    East,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupStatus {
    /// Bytes free where installed games go, when the device reports it.
    pub free_bytes: Option<u64>,
    pub accept_button: AcceptButton,
}

const ES_SETTINGS: &str = "ES-DE/settings/es_settings.xml";
const SWAP_SETTING: &str = "InputSwapButtons";

pub fn status(home_dir: &str, esde_home: &Path) -> SetupStatus {
    SetupStatus {
        free_bytes: installs::free_space(Path::new(&installs::local_root(home_dir))),
        accept_button: accept_button(esde_home),
    }
}

/// ES-DE confirms with the bottom button unless its InputSwapButtons setting is on.
fn accept_button(esde_home: &Path) -> AcceptButton {
    let swapped = std::fs::read_to_string(esde_home.join(ES_SETTINGS))
        .ok()
        .and_then(|xml| esde::read_setting(&xml, SWAP_SETTING))
        .is_some_and(|value| value == "true");
    if swapped {
        AcceptButton::East
    } else {
        AcceptButton::South
    }
}

/// Sets ES-DE's confirm button. ES-DE writes one setting per line and fills in every setting the
/// file leaves out, so a missing file starts with this one alone.
pub fn set_accept_button(esde_home: &Path, button: AcceptButton) -> std::io::Result<()> {
    let path = esde_home.join(ES_SETTINGS);
    let current =
        std::fs::read_to_string(&path).unwrap_or_else(|_| "<?xml version=\"1.0\"?>\n".to_string());
    let name = format!("name=\"{SWAP_SETTING}\"");
    let mut xml: String = current
        .lines()
        .filter(|line| !line.contains(&name))
        .flat_map(|line| [line, "\n"])
        .collect();
    let swapped = button == AcceptButton::East;
    xml.push_str(&format!("<bool {name} value=\"{swapped}\" />\n"));
    if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder)?;
    }
    std::fs::write(path, xml)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn settings(home: &Path) -> String {
        std::fs::read_to_string(home.join(ES_SETTINGS)).unwrap()
    }

    #[test]
    fn es_de_confirms_with_the_bottom_button_until_told_otherwise() {
        let home = tempfile::tempdir().unwrap();
        assert_eq!(accept_button(home.path()), AcceptButton::South);

        set_accept_button(home.path(), AcceptButton::East).unwrap();
        assert_eq!(accept_button(home.path()), AcceptButton::East);
        assert_eq!(
            settings(home.path()),
            "<?xml version=\"1.0\"?>\n<bool name=\"InputSwapButtons\" value=\"true\" />\n"
        );
    }

    #[test]
    fn keeps_es_de_s_other_settings_when_switching_back() {
        let home = tempfile::tempdir().unwrap();
        let file = home.path().join(ES_SETTINGS);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(
            &file,
            "<?xml version=\"1.0\"?>\n<bool name=\"InputSwapButtons\" value=\"true\" />\n<string name=\"ROMDirectory\" value=\"~/ROMs\" />\n",
        )
        .unwrap();

        set_accept_button(home.path(), AcceptButton::South).unwrap();

        assert_eq!(accept_button(home.path()), AcceptButton::South);
        assert_eq!(
            settings(home.path()),
            "<?xml version=\"1.0\"?>\n<string name=\"ROMDirectory\" value=\"~/ROMs\" />\n<bool name=\"InputSwapButtons\" value=\"false\" />\n"
        );
    }
}
