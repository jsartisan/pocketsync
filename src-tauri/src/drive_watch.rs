//! Tells the renderer when a drive is plugged in or pulled out, so games on the library drive
//! light up the moment it mounts. macOS hears it from FSEvents on `/Volumes` and Linux from the
//! kernel's mount table. Windows, and any platform whose watch fails to start, compares the
//! list of mounted drives every second instead.

use std::sync::mpsc;
use std::time::Duration;

use tauri::{AppHandle, Emitter};

const EVENT: &str = "drives:changed";

/// One plug-in mounts a volume in several steps, each with its own notification, so they are
/// gathered into one event.
const SETTLE: Duration = Duration::from_millis(250);

pub fn start(app: AppHandle) {
    let (tx, rx) = mpsc::channel::<()>();
    let spawned = std::thread::Builder::new()
        .name("drive-watch".into())
        .spawn(move || {
            if let Err(err) = watch_events(&tx) {
                log::warn!("Watching for drives through polling instead: {err}");
                poll_mounts(&tx);
            }
        })
        .and_then(|_| {
            std::thread::Builder::new()
                .name("drive-notify".into())
                .spawn(move || {
                    while rx.recv().is_ok() {
                        while rx.recv_timeout(SETTLE).is_ok() {}
                        log::info!("A drive was plugged in or pulled out");
                        if let Err(err) = app.emit(EVENT, ()) {
                            log::warn!("Could not send the drive change: {err}");
                        }
                    }
                })
        });
    if let Err(err) = spawned {
        log::error!("Could not start watching for drives: {err}");
    }
}

#[cfg(target_os = "macos")]
fn watch_events(changed: &mpsc::Sender<()>) -> Result<(), String> {
    use notify::{RecursiveMode, Watcher};

    let (tx, rx) = mpsc::channel();
    let mut watcher = notify::recommended_watcher(tx).map_err(|err| err.to_string())?;
    watcher
        .watch(
            std::path::Path::new("/Volumes"),
            RecursiveMode::NonRecursive,
        )
        .map_err(|err| err.to_string())?;
    for event in rx {
        if event.is_ok() && changed.send(()).is_err() {
            break;
        }
    }
    Ok(())
}

/// The kernel flags `/proc/self/mountinfo` as urgent each time something mounts or unmounts.
#[cfg(target_os = "linux")]
fn watch_events(changed: &mpsc::Sender<()>) -> Result<(), String> {
    use std::os::fd::AsRawFd;

    let mounts = std::fs::File::open("/proc/self/mountinfo").map_err(|err| err.to_string())?;
    let mut poll = libc::pollfd {
        fd: mounts.as_raw_fd(),
        events: libc::POLLPRI,
        revents: 0,
    };
    loop {
        // SAFETY: `poll` points at one valid pollfd whose file stays open for the call.
        let ready = unsafe { libc::poll(&mut poll, 1, -1) };
        if ready < 0 {
            let err = std::io::Error::last_os_error();
            if err.kind() == std::io::ErrorKind::Interrupted {
                continue;
            }
            return Err(err.to_string());
        }
        if poll.revents & libc::POLLPRI != 0 && changed.send(()).is_err() {
            return Ok(());
        }
    }
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn watch_events(_changed: &mpsc::Sender<()>) -> Result<(), String> {
    Err("this platform has no drive notifications".into())
}

fn mount_points(disks: &sysinfo::Disks) -> Vec<std::path::PathBuf> {
    let mut points: Vec<_> = disks
        .list()
        .iter()
        .map(|disk| disk.mount_point().to_path_buf())
        .collect();
    points.sort();
    points
}

fn poll_mounts(changed: &mpsc::Sender<()>) {
    let mut disks = sysinfo::Disks::new_with_refreshed_list();
    let mut known = mount_points(&disks);
    loop {
        std::thread::sleep(Duration::from_secs(1));
        disks.refresh(true);
        let now = mount_points(&disks);
        if now != known {
            known = now;
            if changed.send(()).is_err() {
                return;
            }
        }
    }
}
