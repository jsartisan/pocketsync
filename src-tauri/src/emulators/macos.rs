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

/// The first destination whose folder Pokketsync can write to, creating `~/Applications` if needed.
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

/// Swaps the installed bundle for the new one. The old app stays in place until the new one is
/// fully copied, and comes back if the swap fails.
fn replace_bundle(bundle: &Path, installed: &str) -> Result<(), String> {
    let staging = format!("{installed}.partial");
    let previous = format!("{installed}.previous");
    let _ = fs::remove_dir_all(&staging);
    let _ = fs::remove_dir_all(&previous);
    run("/usr/bin/ditto", &[bundle.as_os_str(), staging.as_ref()])?;
    fs::rename(installed, &previous).map_err(|err| err.to_string())?;
    if let Err(err) = fs::rename(&staging, installed) {
        let _ = fs::rename(&previous, installed);
        return Err(err.to_string());
    }
    let _ = fs::remove_dir_all(&previous);
    Ok(())
}

/// The version the installed app reports in its Info.plist, such as `1.22.2` or `v2.8.2`.
pub fn app_version(app_path: &str) -> Option<String> {
    let info: plist::Dictionary =
        plist::from_file(Path::new(app_path).join("Contents/Info.plist")).ok()?;
    info.get("CFBundleShortVersionString")?
        .as_string()
        .map(str::to_owned)
}

/// Downloads the app and copies its bundle into the first writable destination, returning where
/// it landed. Does nothing when any destination already holds the app.
pub fn install_app(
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
    with_downloaded_bundle(install, on_progress, |bundle| {
        copy_bundle(bundle, &destination)
    })?;
    Ok(destination)
}

/// Downloads the app and puts the new bundle where the old one is installed.
pub fn update_app(
    install: &AppInstall,
    installed: &str,
    on_progress: &mut dyn FnMut(DownloadProgress),
) -> Result<(), String> {
    with_downloaded_bundle(install, on_progress, |bundle| {
        replace_bundle(bundle, installed)
    })
}

/// Downloads the archive or disk image, then hands the app bundle inside it to `place`.
fn with_downloaded_bundle(
    install: &AppInstall,
    on_progress: &mut dyn FnMut(DownloadProgress),
    mut place: impl FnMut(&Path) -> Result<(), String>,
) -> Result<(), String> {
    let temp = TempDir::new("pocketsync-install-")?;
    let download = temp
        .0
        .join(install.url.rsplit('/').next().unwrap_or("download"));
    fs::write(
        &download,
        download_with_progress(&install.url, on_progress)?,
    )
    .map_err(|err| err.to_string())?;
    with_bundle_in(
        &download,
        install.archive,
        &install.bundle_name,
        &temp.0.join("extracted"),
        1,
        &mut place,
    )
}

/// Opens the archive or disk image into `into` and hands the app bundle inside it to `place`. When
/// it holds no bundle but another archive, such as Ship of Harkinian's zip around a disk image, it
/// opens that one too, up to `nested_left` levels down.
fn with_bundle_in(
    file: &Path,
    archive: Archive,
    bundle_name: &str,
    into: &Path,
    nested_left: u8,
    place: &mut dyn FnMut(&Path) -> Result<(), String>,
) -> Result<(), String> {
    let mut open = |dir: &Path| match find_bundle_named(dir, bundle_name) {
        Ok(bundle) => place(&bundle),
        Err(error) => match nested_archive(dir) {
            Some((inner, kind)) if nested_left > 0 => with_bundle_in(
                &inner,
                kind,
                bundle_name,
                &into.with_extension("nested"),
                nested_left - 1,
                place,
            ),
            _ => Err(error),
        },
    };
    if archive != Archive::Dmg {
        fs::create_dir_all(into).map_err(|err| err.to_string())?;
    }
    match archive {
        Archive::Dmg => {
            run(
                "/usr/bin/hdiutil",
                &[
                    "attach".as_ref(),
                    "-nobrowse".as_ref(),
                    "-readonly".as_ref(),
                    "-noautoopen".as_ref(),
                    "-mountpoint".as_ref(),
                    into.as_os_str(),
                    file.as_os_str(),
                ],
            )?;
            let placed = open(into);
            let _ = run(
                "/usr/bin/hdiutil",
                &["detach".as_ref(), into.as_os_str(), "-force".as_ref()],
            );
            placed
        }
        Archive::Zip => {
            run(
                "/usr/bin/ditto",
                &[
                    "-x".as_ref(),
                    "-k".as_ref(),
                    file.as_os_str(),
                    into.as_os_str(),
                ],
            )?;
            open(into)
        }
        Archive::TarXz => {
            run(
                "/usr/bin/tar",
                &[
                    "-xJf".as_ref(),
                    file.as_os_str(),
                    "-C".as_ref(),
                    into.as_os_str(),
                ],
            )?;
            open(into)
        }
    }
}

/// The bundle named `bundle_name` at the folder's root, or else any app bundle `find_bundle` finds.
fn find_bundle_named(dir: &Path, bundle_name: &str) -> Result<PathBuf, String> {
    let named = dir.join(bundle_name);
    if named.exists() {
        return Ok(named);
    }
    find_bundle(dir)
}

/// The first archive or disk image at the folder's root.
fn nested_archive(dir: &Path) -> Option<(PathBuf, Archive)> {
    let mut entries: Vec<PathBuf> = fs::read_dir(dir)
        .ok()?
        .flatten()
        .map(|entry| entry.path())
        .collect();
    entries.sort();
    entries.into_iter().find_map(|path| {
        let archive = Archive::from_file_name(&path.file_name()?.to_string_lossy())?;
        Some((path, archive))
    })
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

/// Starts the emulator in its own process group, so it outlives a Pokketsync restart.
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
    fn finds_the_archive_a_download_wraps_when_it_holds_no_app() {
        let temp = TempDir::new("pocketsync-test-").unwrap();
        fs::write(temp.0.join("readme.txt"), b"").unwrap();
        fs::write(temp.0.join("SoH.dmg"), b"").unwrap();
        assert!(find_bundle_named(&temp.0, "soh.app").is_err());
        assert_eq!(
            nested_archive(&temp.0),
            Some((temp.0.join("SoH.dmg"), Archive::Dmg))
        );
        fs::create_dir_all(temp.0.join("Other.app")).unwrap();
        assert_eq!(
            find_bundle_named(&temp.0, "soh.app"),
            Ok(temp.0.join("Other.app"))
        );
    }

    #[test]
    fn reads_the_version_an_installed_app_reports() {
        let temp = TempDir::new("pocketsync-test-").unwrap();
        let app = temp.0.join("PCSX2.app");
        fs::create_dir_all(app.join("Contents")).unwrap();
        let mut info = plist::Dictionary::new();
        info.insert("CFBundleShortVersionString".into(), "v2.8.2".into());
        plist::to_file_binary(app.join("Contents/Info.plist"), &info).unwrap();
        assert_eq!(
            app_version(&app.to_string_lossy()).as_deref(),
            Some("v2.8.2")
        );
        assert_eq!(
            app_version(&temp.0.join("Missing.app").to_string_lossy()),
            None
        );
    }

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
