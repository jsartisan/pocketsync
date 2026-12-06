//! Android phones and handhelds plugged in over USB, found through adb.

use std::path::PathBuf;
use std::process::Command;

use serde::Serialize;

#[derive(Debug, Clone, Copy, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum PhoneState {
    Ready,
    Unauthorized,
    Offline,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UsbPhone {
    pub serial: String,
    pub name: String,
    pub model: String,
    pub state: PhoneState,
}

/// Every phone adb sees. Empty when adb is not installed, since most people don't have it.
pub fn list() -> Vec<UsbPhone> {
    if cfg!(any(target_os = "android", target_os = "ios")) {
        return Vec::new();
    }
    let Some(adb) = find_adb() else {
        return Vec::new();
    };
    let Some(listing) = run(&adb, &["devices", "-l"]) else {
        return Vec::new();
    };
    parse_devices(&listing)
        .into_iter()
        .map(|mut phone| {
            if phone.state == PhoneState::Ready {
                if let Some(props) = run(&adb, &["-s", &phone.serial, "shell", PROPS_SCRIPT]) {
                    let (name, model) = read_props(&props);
                    phone.name = name.unwrap_or(phone.name);
                    phone.model = model.unwrap_or(phone.model);
                }
            }
            phone
        })
        .collect()
}

/// Prints the name the owner sees in the phone's settings, the marketing name, the maker and the model.
const PROPS_SCRIPT: &str = "settings get global device_name; getprop ro.product.marketname; getprop ro.product.manufacturer; getprop ro.product.model";

/// The phone's display name and its model number, as `PROPS_SCRIPT` prints them.
fn read_props(props: &str) -> (Option<String>, Option<String>) {
    let mut lines = props
        .lines()
        .map(str::trim)
        .map(|line| (!line.is_empty() && line != "null").then_some(line));
    let device_name = lines.next().flatten();
    let market_name = lines.next().flatten();
    let maker = lines.next().flatten();
    let model = lines.next().flatten();
    let name = match (device_name.or(market_name), maker, model) {
        (Some(name), _, _) => Some(name.to_string()),
        (None, Some(maker), Some(model)) => Some(format!("{} {model}", capitalize(maker))),
        (None, None, Some(model)) => Some(model.to_string()),
        _ => None,
    };
    (name, model.map(str::to_string))
}

fn capitalize(word: &str) -> String {
    let mut chars = word.chars();
    chars
        .next()
        .map(|first| first.to_uppercase().chain(chars).collect())
        .unwrap_or_default()
}

/// Parses `adb devices -l`, whose rows read `<serial> <state> usb:1-1 product:x model:SM_S928B ...`.
fn parse_devices(listing: &str) -> Vec<UsbPhone> {
    let mut phones = Vec::new();
    for line in listing
        .lines()
        .skip_while(|line| !line.starts_with("List of devices"))
        .skip(1)
    {
        let mut fields = line.split_whitespace();
        let (Some(serial), Some(state)) = (fields.next(), fields.next()) else {
            continue;
        };
        let state = match state {
            "device" => PhoneState::Ready,
            "unauthorized" => PhoneState::Unauthorized,
            _ => PhoneState::Offline,
        };
        let model = fields
            .find_map(|field| field.strip_prefix("model:"))
            .map(|model| model.replace('_', " "))
            .unwrap_or_default();
        let name = if model.is_empty() {
            "Android device".to_string()
        } else {
            model.clone()
        };
        phones.push(UsbPhone {
            serial: serial.to_string(),
            name,
            model,
            state,
        });
    }
    phones
}

/// Desktop apps don't inherit the shell's PATH on macOS, so look where the SDK and Homebrew put adb first.
fn find_adb() -> Option<PathBuf> {
    let exe = if cfg!(windows) { "adb.exe" } else { "adb" };
    let env = |key: &str| std::env::var_os(key).map(PathBuf::from);
    let mut candidates: Vec<PathBuf> = ["ANDROID_HOME", "ANDROID_SDK_ROOT"]
        .iter()
        .filter_map(|key| env(key))
        .map(|sdk| sdk.join("platform-tools").join(exe))
        .collect();
    if let Some(home) = env("HOME") {
        candidates.push(home.join("Library/Android/sdk/platform-tools").join(exe));
        candidates.push(home.join("Android/Sdk/platform-tools").join(exe));
    }
    if let Some(local) = env("LOCALAPPDATA") {
        candidates.push(local.join("Android/Sdk/platform-tools").join(exe));
    }
    candidates.extend(
        [
            "/opt/homebrew/bin/adb",
            "/usr/local/bin/adb",
            "/usr/bin/adb",
        ]
        .iter()
        .map(PathBuf::from),
    );
    if let Some(found) = candidates.into_iter().find(|path| path.is_file()) {
        return Some(found);
    }
    std::env::split_paths(&std::env::var_os("PATH")?)
        .map(|dir| dir.join(exe))
        .find(|path| path.is_file())
}

fn run(adb: &PathBuf, args: &[&str]) -> Option<String> {
    let mut command = Command::new(adb);
    command.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    match command.output() {
        Ok(output) if output.status.success() => {
            Some(String::from_utf8_lossy(&output.stdout).into_owned())
        }
        Ok(output) => {
            log::warn!(
                "adb {args:?} failed: {}",
                String::from_utf8_lossy(&output.stderr).trim()
            );
            None
        }
        Err(err) => {
            log::warn!("adb {args:?}: {err}");
            None
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_each_phone_from_the_adb_listing() {
        let listing = "* daemon started successfully\n\
            List of devices attached\n\
            R5CX1234567            device usb:1-1 product:e3qxeea model:SM_S928B device:e3q transport_id:1\n\
            RFCW7654321            unauthorized usb:1-2 transport_id:2\n\
            0123456789AB           offline\n\n";
        let phones = parse_devices(listing);
        assert_eq!(
            phones,
            vec![
                UsbPhone {
                    serial: "R5CX1234567".into(),
                    name: "SM S928B".into(),
                    model: "SM S928B".into(),
                    state: PhoneState::Ready,
                },
                UsbPhone {
                    serial: "RFCW7654321".into(),
                    name: "Android device".into(),
                    model: String::new(),
                    state: PhoneState::Unauthorized,
                },
                UsbPhone {
                    serial: "0123456789AB".into(),
                    name: "Android device".into(),
                    model: String::new(),
                    state: PhoneState::Offline,
                },
            ]
        );
    }

    #[test]
    fn names_a_phone_the_way_its_owner_does() {
        let read = |props: &str| {
            let (name, model) = read_props(props);
            (name.unwrap_or_default(), model.unwrap_or_default())
        };
        assert_eq!(
            read("Galaxy S24 Ultra\n\nsamsung\nSM-S928B\n"),
            ("Galaxy S24 Ultra".into(), "SM-S928B".into())
        );
        assert_eq!(
            read("null\nRetroid Pocket 5\nRetroid\nRP5\n"),
            ("Retroid Pocket 5".into(), "RP5".into())
        );
        assert_eq!(
            read("null\n\nAYANEO\nPocket S\n"),
            ("AYANEO Pocket S".into(), "Pocket S".into())
        );
        assert_eq!(read("null\n\n\n\n"), (String::new(), String::new()));
    }

    #[test]
    fn serializes_for_the_renderer() {
        let phone = UsbPhone {
            serial: "R5CX".into(),
            name: "Galaxy S24 Ultra".into(),
            model: "SM S928B".into(),
            state: PhoneState::Unauthorized,
        };
        let json = serde_json::to_value(phone).unwrap();
        assert_eq!(json["state"], "unauthorized");
        assert_eq!(json["serial"], "R5CX");
    }
}
