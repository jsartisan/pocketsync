/// The key of a `key = value` line, as RetroArch's `^\s*([\w.]+)\s*=` reads it.
fn config_key(line: &str) -> Option<&str> {
    let trimmed = line.trim_start();
    let end = trimmed
        .find(|c: char| !(c.is_ascii_alphanumeric() || c == '_' || c == '.'))
        .unwrap_or(trimmed.len());
    let (key, rest) = trimmed.split_at(end);
    (!key.is_empty() && rest.trim_start().starts_with('=')).then_some(key)
}

/// Sets `key = "value"` lines in a RetroArch config, keeping every other line as it was.
pub fn merge_retroarch_config(current: Option<&str>, updates: &[(&str, String)]) -> String {
    let mut lines: Vec<String> = current
        .unwrap_or("")
        .split('\n')
        .map(String::from)
        .collect();
    if lines.last().is_some_and(String::is_empty) {
        lines.pop();
    }
    let mut written = Vec::new();
    for line in &mut lines {
        let Some(key) = config_key(line).map(String::from) else {
            continue;
        };
        if let Some((_, value)) = updates.iter().find(|(name, _)| *name == key) {
            *line = format!("{key} = \"{value}\"");
            written.push(key);
        }
    }
    for (key, value) in updates {
        if !written.iter().any(|done| done == key) {
            lines.push(format!("{key} = \"{value}\""));
        }
    }
    format!("{}\n", lines.join("\n"))
}

fn escape_xml(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('"', "&quot;")
        .replace('<', "&lt;")
}

/// Where `<string name="NAME" value="…" />` sits in the XML, matching `value="[^"]*"\s*/>`.
fn find_entry(xml: &str, name: &str) -> Option<(usize, usize)> {
    let prefix = format!("<string name=\"{name}\" value=\"");
    let mut from = 0;
    while let Some(found) = xml[from..].find(&prefix) {
        let start = from + found;
        let value_start = start + prefix.len();
        if let Some(quote) = xml[value_start..].find('"') {
            let after = &xml[value_start + quote + 1..];
            let spaces = after.len() - after.trim_start().len();
            if after[spaces..].starts_with("/>") {
                return Some((start, value_start + quote + 1 + spaces + 2));
            }
        }
        from = start + 1;
    }
    None
}

/// Sets `<string name=… value=… />` entries in ES-DE's es_settings.xml, keeping the rest.
pub fn merge_esde_settings(current: Option<&str>, updates: &[(&str, String)]) -> String {
    let mut xml = current.unwrap_or("<?xml version=\"1.0\"?>\n").to_string();
    for (name, value) in updates {
        let entry = format!("<string name=\"{name}\" value=\"{}\" />", escape_xml(value));
        match find_entry(&xml, name) {
            Some((start, end)) => xml.replace_range(start..end, &entry),
            None => {
                if !xml.ends_with('\n') {
                    xml.push('\n');
                }
                xml.push_str(&entry);
                xml.push('\n');
            }
        }
    }
    xml
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_matching_keys_keeps_other_lines_and_appends_missing_keys() {
        let current = "video_fullscreen = \"true\"\nsystem_directory = \"/old\"\n";
        assert_eq!(
            merge_retroarch_config(
                Some(current),
                &[("system_directory", "/bios".into()), ("savefile_directory", "/saves".into())]
            ),
            "video_fullscreen = \"true\"\nsystem_directory = \"/bios\"\nsavefile_directory = \"/saves\"\n"
        );
    }

    #[test]
    fn changes_nothing_on_a_second_run() {
        let updates = [("system_directory", "/bios".to_string())];
        let once = merge_retroarch_config(None, &updates);
        assert_eq!(merge_retroarch_config(Some(&once), &updates), once);
    }

    #[test]
    fn sets_rom_directory_in_place_and_escapes_xml() {
        let current = "<?xml version=\"1.0\"?>\n<bool name=\"ShowHelpPrompts\" value=\"true\" />\n<string name=\"ROMDirectory\" value=\"~/ROMs\" />\n";
        assert_eq!(
            merge_esde_settings(Some(current), &[("ROMDirectory", "/media/R&D \"games\"/roms".into())]),
            "<?xml version=\"1.0\"?>\n<bool name=\"ShowHelpPrompts\" value=\"true\" />\n<string name=\"ROMDirectory\" value=\"/media/R&amp;D &quot;games&quot;/roms\" />\n"
        );
    }

    #[test]
    fn appends_a_missing_entry_on_its_own_line() {
        assert_eq!(
            merge_esde_settings(
                Some("<?xml version=\"1.0\"?>"),
                &[("MediaDirectory", "/m".into())]
            ),
            "<?xml version=\"1.0\"?>\n<string name=\"MediaDirectory\" value=\"/m\" />\n"
        );
    }
}
