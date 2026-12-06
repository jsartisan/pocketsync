use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use super::catalog::MacHost;
use super::install::DmgInstall;
use super::launch::{expand_home, Core, LaunchCommand, PreLaunch};
use super::{download, run, unzip_flat};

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

/// Copies the app bundle out of the disk image into the first writable destination and returns
/// where it landed. Does nothing when any destination already holds the app.
pub fn install_dmg(install: &DmgInstall) -> Result<String, String> {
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
    fs::write(&image, download(&install.url)?).map_err(|err| err.to_string())?;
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
    // Copy beside the destination, then rename, so a failed copy never looks like an installed app.
    let staging = format!("{destination}.partial");
    let _ = fs::remove_dir_all(&staging);
    let copied = run(
        "/usr/bin/ditto",
        &[
            mount_point.join(&install.bundle_name).as_os_str(),
            staging.as_ref(),
        ],
    )
    .and_then(|()| fs::rename(&staging, &destination).map_err(|err| err.to_string()));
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
