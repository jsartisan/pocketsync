use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use super::catalog::MacHost;
use super::install::{AppInstall, Archive};
use super::launch::{expand_home, set_ini_values, Core, LaunchCommand, PreLaunch};
use super::{download, download_with_progress, run, unzip_flat, DownloadProgress};

/// The first of the spec's app bundles present on disk.
pub fn find_installed_app(spec: &MacHost, home_dir: &str) -> Option<String> {
    spec.app_paths
        .iter()
        .map(|path| expand_home(path, home_dir))
        .find(|path| Path::new(path).exists())
}

fn is_writable(dir: &Path) -> bool {
    let probe = dir.join(format!(".pocketsync-{}", uuid::Uuid::new_v4()));
    let writable = fs::write(&probe, b"").is_ok();
    let _ = fs::remove_file(&probe);
    writable
}

/// The first destination whose folder Pocketsync can write to, creating `~/Applications` if needed.
fn writable_destination(destinations: &[String]) -> Result<String, String> {
    let parent = |destination: &String| {
        Path::new(destination)
            .parent()
            .map(Path::to_path_buf)
            .unwrap_or_default()
    };
    for destination in destinations {
        let dir = parent(destination);
        if fs::create_dir_all(&dir).is_ok() && is_writable(&dir) {
            return Ok(destination.clone());
        }
    }
    let dirs: Vec<_> = destinations
        .iter()
        .map(|destination| parent(destination).display().to_string())
        .collect();
    Err(format!(
        "None of these folders is writable: {}",
        dirs.join(", ")
    ))
}

struct TempDir(PathBuf);

impl TempDir {
    fn new(prefix: &str) -> Result<Self, String> {
        let dir = std::env::temp_dir().join(format!("{prefix}{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).map_err(|err| err.to_string())?;
        Ok(Self(dir))
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

/// The app bundle in an extracted archive, at its root or one folder down (Azahar ships it in a folder).
fn find_bundle(dir: &Path) -> Result<PathBuf, String> {
    let entries = |dir: &Path| -> Vec<PathBuf> {
        fs::read_dir(dir)
            .map(|entries| entries.flatten().map(|entry| entry.path()).collect())
            .unwrap_or_default()
    };
    let is_app = |path: &PathBuf| path.extension().is_some_and(|ext| ext == "app");
    let top = entries(dir);
    if let Some(app) = top.iter().find(|path| is_app(path)) {
        return Ok(app.clone());
    }
    top.iter()
        .filter(|path| path.is_dir())
        .flat_map(|folder| entries(folder))
        .find(is_app)
        .ok_or_else(|| "The download did not contain an app".to_string())
}

/// Copies the bundle beside the destination, then renames it, so a failed copy never looks like an installed app.
fn copy_bundle(bundle: &Path, destination: &str) -> Result<(), String> {
    let staging = format!("{destination}.partial");
    let _ = fs::remove_dir_all(&staging);
    run("/usr/bin/ditto", &[bundle.as_os_str(), staging.as_ref()])?;
    fs::rename(&staging, destination).map_err(|err| err.to_string())
}

/// Downloads the app and copies its bundle into the first writable destination, returning where
/// it landed. Does nothing when any destination already holds the app.
pub fn install_app(
    install: &AppInstall,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> Result<String, String> {
    match install.archive {
        Archive::Dmg => install_dmg(install, on_progress),
        Archive::TarXz | Archive::Zip => install_archive(install, on_progress),
    }
}

fn install_archive(
    install: &AppInstall,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> Result<String, String> {
    if let Some(present) = install
        .destinations
        .iter()
        .find(|destination| Path::new(destination).exists())
    {
        return Ok(present.clone());
    }
    let destination = writable_destination(&install.destinations)?;
    let temp = TempDir::new("pocketsync-install-")?;
    let archive = temp.0.join("download");
    let extracted = temp.0.join("extracted");
    fs::create_dir_all(&extracted).map_err(|err| err.to_string())?;
    fs::write(&archive, download_with_progress(&install.url, on_progress)?)
        .map_err(|err| err.to_string())?;
    match install.archive {
        Archive::Zip => run(
            "/usr/bin/ditto",
            &[
                "-x".as_ref(),
                "-k".as_ref(),
                archive.as_os_str(),
                extracted.as_os_str(),
            ],
        )?,
        _ => run(
            "/usr/bin/tar",
            &[
                "-xJf".as_ref(),
                archive.as_os_str(),
                "-C".as_ref(),
                extracted.as_os_str(),
            ],
        )?,
    }
    copy_bundle(&find_bundle(&extracted)?, &destination)?;
    Ok(destination)
}

fn install_dmg(
    install: &AppInstall,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> Result<String, String> {
    if let Some(present) = install
        .destinations
        .iter()
        .find(|destination| Path::new(destination).exists())
    {
        return Ok(present.clone());
    }
    let destination = writable_destination(&install.destinations)?;

    let temp = TempDir::new("pocketsync-install-")?;
    let image_name = install.url.rsplit('/').next().unwrap_or("image.dmg");
    let image = temp.0.join(image_name);
    let mount_point = temp.0.join("mount");
    fs::write(&image, download_with_progress(&install.url, on_progress)?)
        .map_err(|err| err.to_string())?;
    run(
        "/usr/bin/hdiutil",
        &[
            "attach".as_ref(),
            "-nobrowse".as_ref(),
            "-readonly".as_ref(),
            "-noautoopen".as_ref(),
            "-mountpoint".as_ref(),
            mount_point.as_os_str(),
            image.as_os_str(),
        ],
    )?;
    let copied = copy_bundle(&mount_point.join(&install.bundle_name), &destination);
    let _ = run(
        "/usr/bin/hdiutil",
        &[
            "detach".as_ref(),
            mount_point.as_os_str(),
            "-force".as_ref(),
        ],
    );
    copied?;
    if !Path::new(&destination).exists() {
        return Err(format!(
            "Disk image did not contain {}",
            install.bundle_name
        ));
    }
    Ok(destination)
}

/// Downloads the core from the libretro buildbot unless RetroArch already has it.
fn ensure_core(core: &Core) -> Result<(), String> {
    let file = Path::new(&core.file);
    if file.exists() {
        return Ok(());
    }
    let zip = download(&core.download_url)?;
    let cores_dir = file.parent().unwrap_or(Path::new("."));
    unzip_flat(&zip, cores_dir)?;
    if !file.exists() {
        return Err(format!(
            "Core archive did not contain {}",
            file.file_name().unwrap_or_default().to_string_lossy()
        ));
    }
    Ok(())
}

pub fn prepare(step: &PreLaunch) -> Result<(), String> {
    match step {
        PreLaunch::EnsureCore(core) => ensure_core(core),
        PreLaunch::CreateDir(dir) => fs::create_dir_all(dir).map_err(|err| err.to_string()),
        PreLaunch::WriteFile { path, contents } => {
            if let Some(dir) = Path::new(path).parent() {
                fs::create_dir_all(dir).map_err(|err| err.to_string())?;
            }
            fs::write(path, contents).map_err(|err| err.to_string())
        }
        PreLaunch::SetIniValues { path, values } => {
            let current = match fs::read_to_string(path) {
                Ok(contents) => contents,
                Err(err) if err.kind() == std::io::ErrorKind::NotFound => String::new(),
                Err(err) => return Err(err.to_string()),
            };
            if let Some(dir) = Path::new(path).parent() {
                fs::create_dir_all(dir).map_err(|err| err.to_string())?;
            }
            fs::write(path, set_ini_values(&current, values)).map_err(|err| err.to_string())
        }
        PreLaunch::Run { command, args } => {
            let args: Vec<&std::ffi::OsStr> = args.iter().map(|arg| arg.as_ref()).collect();
            run(command, &args)
        }
    }
}

/// Starts the emulator in its own process group, so it outlives a Pocketsync restart.
pub fn spawn(command: &LaunchCommand) -> Result<std::process::Child, String> {
    let mut child = Command::new(&command.command);
    child
        .args(&command.args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(unix)]
    std::os::unix::process::CommandExt::process_group(&mut child, 0);
    child.spawn().map_err(|err| err.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_app_at_the_archive_root_or_one_folder_down() {
        let temp = TempDir::new("pocketsync-test-").unwrap();
        let nested = temp.0.join("azahar-macos-universal-2127.1");
        fs::create_dir_all(nested.join("Azahar.app")).unwrap();
        fs::create_dir_all(nested.join("scripting")).unwrap();
        assert_eq!(find_bundle(&temp.0).unwrap(), nested.join("Azahar.app"));

        fs::create_dir_all(temp.0.join("PCSX2-v2.8.2.app")).unwrap();
        assert_eq!(
            find_bundle(&temp.0).unwrap(),
            temp.0.join("PCSX2-v2.8.2.app")
        );
    }
}
