//! Diagnostics export: the app's log files and a manifest describing the system, zipped.

use std::path::{Path, PathBuf};

use crate::backup;

pub fn manifest(app_version: &str) -> String {
    format!(
        "Pokketsync Diagnostics
Generated: {}

App Version: {app_version}
Platform: {}
Architecture: {}
Tauri: {}

Operating System:
  Type: {}
  Family: {}
",
        backup::today(),
        std::env::consts::OS,
        std::env::consts::ARCH,
        tauri::VERSION,
        std::env::consts::OS,
        std::env::consts::FAMILY,
    )
}

fn log_files(log_dir: &Path) -> Vec<(String, PathBuf)> {
    let Ok(entries) = std::fs::read_dir(log_dir) else {
        log::warn!("Log directory does not exist: {}", log_dir.display());
        return Vec::new();
    };
    let mut files: Vec<_> = entries
        .flatten()
        .map(|entry| {
            (
                entry.file_name().to_string_lossy().into_owned(),
                entry.path(),
            )
        })
        .filter(|(name, _)| name.ends_with(".log"))
        .collect();
    files.sort();
    files
}

pub fn export_logs_to_zip(
    log_dir: &Path,
    zip_path: &Path,
    app_version: &str,
) -> Result<(), String> {
    let temp = tempfile::Builder::new()
        .prefix("pocketsync-logs-export-")
        .tempdir()
        .map_err(|err| err.to_string())?;
    let mut files = log_files(log_dir);
    if files.is_empty() {
        log::warn!("No log files found to export");
    }
    let manifest_path = temp.path().join("manifest.txt");
    std::fs::write(&manifest_path, manifest(app_version)).map_err(|err| err.to_string())?;
    files.push(("manifest.txt".into(), manifest_path));
    backup::write_zip(zip_path, &files)
}

#[cfg(test)]
mod tests {
    use std::io::Read;

    use super::*;

    #[test]
    fn zips_every_log_file_with_a_manifest() {
        let dir = tempfile::tempdir().unwrap();
        let logs = dir.path().join("logs");
        std::fs::create_dir(&logs).unwrap();
        std::fs::write(logs.join("Pokketsync.log"), "hello").unwrap();
        std::fs::write(logs.join("notes.txt"), "skip").unwrap();
        let zip_path = dir.path().join("logs.zip");

        export_logs_to_zip(&logs, &zip_path, "0.9.0").unwrap();

        let mut zip = zip::ZipArchive::new(std::fs::File::open(&zip_path).unwrap()).unwrap();
        let mut names: Vec<_> = zip.file_names().map(String::from).collect();
        names.sort();
        assert_eq!(names, ["Pokketsync.log", "manifest.txt"]);
        let mut manifest = String::new();
        zip.by_name("manifest.txt")
            .unwrap()
            .read_to_string(&mut manifest)
            .unwrap();
        assert!(manifest.contains("App Version: 0.9.0"));
    }

    #[test]
    fn exports_just_the_manifest_when_there_are_no_logs() {
        let dir = tempfile::tempdir().unwrap();
        let zip_path = dir.path().join("logs.zip");
        export_logs_to_zip(&dir.path().join("missing"), &zip_path, "0.9.0").unwrap();
        let zip = zip::ZipArchive::new(std::fs::File::open(&zip_path).unwrap()).unwrap();
        assert_eq!(zip.file_names().collect::<Vec<_>>(), ["manifest.txt"]);
    }
}
