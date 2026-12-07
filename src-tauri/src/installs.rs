//! Games installed on this device: copies kept in a local library at `~/Pocketsync`, laid out
//! like the master library, so they play with the library drive unplugged. Saves stay local while
//! a game runs and meet the library's again whenever the drive is connected.

use std::fs;
use std::path::Path;
use std::time::SystemTime;

use crate::emulators::catalog::EmulatorId;
use crate::emulators::launch::{join, LibraryLayout};
use crate::library::{self, Rom};
use crate::libretro::{file_stem, MediaKind};
use crate::storage;
use crate::systems;

const MEDIA_KINDS: [MediaKind; 3] = [
    MediaKind::Covers,
    MediaKind::Screenshots,
    MediaKind::Titlescreens,
];

/// The local library on this device. Android keeps it in shared storage, where emulator apps can
/// open the games.
pub fn local_root(home_dir: &str) -> String {
    if cfg!(target_os = "android") {
        return ANDROID_LOCAL_ROOT.to_string();
    }
    join(home_dir, "Pocketsync")
}

const ANDROID_LOCAL_ROOT: &str = "/storage/emulated/0/Pocketsync";

/// Where a game file lives in a library with the standard layout.
pub fn rom_path(root: &str, system: &str, filename: &str) -> String {
    join(
        &join(&join(root, "roms"), systems::esde_folder(system)),
        filename,
    )
}

fn media_paths(root: &str, system: &str, filename: &str) -> Vec<String> {
    let folder = join(&join(root, "media"), systems::esde_folder(system));
    let name = format!("{}.png", file_stem(filename));
    MEDIA_KINDS
        .iter()
        .map(|kind| join(&join(&folder, kind.folder()), &name))
        .collect()
}

/// One emulator save folder for a system, in the master library and in the local one.
#[derive(Debug, Clone, PartialEq)]
pub struct SaveFolder {
    pub library: String,
    pub local: String,
}

/// The save and state folders a system's games write to, which every game of that system shares.
pub fn save_folders(
    library_root: &str,
    local_root: &str,
    emulator: EmulatorId,
    system: &str,
) -> Vec<SaveFolder> {
    let library = LibraryLayout::new(library_root);
    let local = LibraryLayout::new(local_root);
    vec![
        SaveFolder {
            library: library.saves(emulator, system),
            local: local.saves(emulator, system),
        },
        SaveFolder {
            library: library.states(emulator, system),
            local: local.states(emulator, system),
        },
    ]
}

/// Everything that installing one game copies. Each step converges when it runs again.
#[derive(Debug, PartialEq)]
pub struct InstallPlan {
    /// The game file, copied unless the local copy has the same size.
    pub rom: (String, String),
    /// BIOS files the local library is missing or holds older copies of.
    pub bios: (String, String),
    /// Covers, screenshots and title screens the library has for the game.
    pub media: Vec<(String, String)>,
    pub saves: Vec<SaveFolder>,
}

pub fn plan_install(
    rom: &Rom,
    emulator: EmulatorId,
    library_root: &str,
    local_root: &str,
) -> InstallPlan {
    InstallPlan {
        rom: (
            rom.file_path.clone(),
            rom_path(local_root, &rom.system, &rom.filename),
        ),
        bios: (
            LibraryLayout::new(library_root).bios(),
            LibraryLayout::new(local_root).bios(),
        ),
        media: media_paths(library_root, &rom.system, &rom.filename)
            .into_iter()
            .zip(media_paths(local_root, &rom.system, &rom.filename))
            .collect(),
        saves: save_folders(library_root, local_root, emulator, &rom.system),
    }
}

/// Copies to a hidden file beside `to` and renames it, so a cut-off copy never looks installed.
/// Keeps the source's modified time, which save syncing compares.
pub(crate) fn copy_file(from: &Path, to: &Path) -> std::io::Result<()> {
    if let Some(dir) = to.parent() {
        fs::create_dir_all(dir)?;
    }
    let name = to.file_name().unwrap_or_default().to_string_lossy();
    let partial = to.with_file_name(format!(".{name}.partial"));
    let copied = (|| {
        let mut copy = fs::File::create(&partial)?;
        std::io::copy(&mut storage::open(from)?, &mut copy)?;
        // A library drive Android reaches only through the folder picker has no modified times.
        if let Ok(modified) = fs::metadata(from).and_then(|meta| meta.modified()) {
            copy.set_modified(modified)?;
        }
        Ok(())
    })();
    if copied.is_err() {
        // A cut-off copy of a large game would otherwise keep holding the space it filled.
        let _ = fs::remove_file(&partial);
    }
    copied.and_then(|()| fs::rename(&partial, to))
}

fn modified(path: &Path) -> Option<SystemTime> {
    fs::metadata(path).and_then(|meta| meta.modified()).ok()
}

/// Copies every file under `from` that `to` lacks or holds an older copy of.
pub fn copy_newer(from: &Path, to: &Path) -> std::io::Result<()> {
    let Ok(entries) = fs::read_dir(from) else {
        return Ok(());
    };
    for entry in entries {
        let entry = entry?;
        let name = entry.file_name();
        if name.to_string_lossy().ends_with(".partial") {
            continue;
        }
        let (source, target) = (entry.path(), to.join(&name));
        if entry.file_type()?.is_dir() {
            copy_newer(&source, &target)?;
            continue;
        }
        let newer = match (modified(&source), modified(&target)) {
            (Some(source), Some(target)) => source > target,
            (_, None) => true,
            (None, Some(_)) => false,
        };
        if newer {
            copy_file(&source, &target)?;
        }
    }
    Ok(())
}

/// Meets the local save folders with the library's, newest copy of each file winning on both
/// sides. Does nothing while the library drive is unplugged.
pub fn sync_saves(folders: &[SaveFolder], library_root: &str) -> std::io::Result<()> {
    // Writing to a library drive on Android goes through the folder picker's grant, which save
    // sync doesn't use yet, so saves stay on the phone.
    if cfg!(target_os = "android") {
        return Ok(());
    }
    if !library::availability(Path::new(library_root)).exists {
        return Ok(());
    }
    for folder in folders {
        let (library, local) = (Path::new(&folder.library), Path::new(&folder.local));
        copy_newer(local, library)?;
        copy_newer(library, local)?;
    }
    Ok(())
}

/// Copies `from` over `to` unless `to` already has the same size.
pub fn copy_if_changed(from: &Path, to: &Path) -> std::io::Result<()> {
    let same_size = match (storage::metadata(from), fs::metadata(to)) {
        (Ok(source), Ok(copy)) => source.len == copy.len(),
        _ => false,
    };
    if same_size {
        return Ok(());
    }
    copy_file(from, to)
}

/// Bytes the game file still needs on this device: none when a copy of the same size is there.
pub fn bytes_to_copy(plan: &InstallPlan, size: u64) -> u64 {
    match fs::metadata(&plan.rom.1) {
        Ok(copy) if copy.len() == size => 0,
        _ => size,
    }
}

/// Free bytes on the storage that would hold `path`, read from its nearest folder that exists.
pub fn free_space(path: &Path) -> Option<u64> {
    let folder = path.ancestors().find(|folder| folder.is_dir())?;
    fs4::statvfs(folder)
        .ok()
        .map(|stats| stats.available_space())
}

pub fn run_install(plan: &InstallPlan, library_root: &str) -> std::io::Result<()> {
    copy_if_changed(Path::new(&plan.rom.0), Path::new(&plan.rom.1))?;
    copy_newer(Path::new(&plan.bios.0), Path::new(&plan.bios.1))?;
    for (from, to) in &plan.media {
        if Path::new(from).exists() {
            copy_file(Path::new(from), Path::new(to))?;
        }
    }
    sync_saves(&plan.saves, library_root)
}

/// The local copy of the game, when it is installed.
pub fn installed_copy(rom: &Rom, local_root: &str) -> Option<String> {
    let path = rom_path(local_root, &rom.system, &rom.filename);
    Path::new(&path).is_file().then_some(path)
}

/// Deletes the local game file and its media. Saves and BIOS stay, because other games share them.
pub fn remove(rom: &Rom, local_root: &str) -> std::io::Result<()> {
    let paths = std::iter::once(rom_path(local_root, &rom.system, &rom.filename))
        .chain(media_paths(local_root, &rom.system, &rom.filename));
    for path in paths {
        match fs::remove_file(&path) {
            Err(err) if err.kind() != std::io::ErrorKind::NotFound => return Err(err),
            _ => {}
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_same_size_copy_needs_no_space() {
        let dir = tempfile::tempdir().unwrap();
        let local = dir.path().join("local/roms/nes/Game.nes");
        let plan = InstallPlan {
            rom: (
                "/library/Game.nes".into(),
                local.to_string_lossy().into_owned(),
            ),
            bios: (String::new(), String::new()),
            media: vec![],
            saves: vec![],
        };
        assert_eq!(bytes_to_copy(&plan, 4), 4);
        write(&local, "abcd");
        assert_eq!(bytes_to_copy(&plan, 4), 0);
        assert!(free_space(&local.with_file_name("missing/deeper.nes")).is_some());
    }
    use std::time::Duration;

    fn rom(file_path: &str, system: &str) -> Rom {
        Rom::for_test(file_path, system)
    }

    fn write(path: &Path, contents: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn age(path: &Path, seconds: u64) {
        let time = SystemTime::now() - Duration::from_secs(seconds);
        fs::File::options()
            .write(true)
            .open(path)
            .unwrap()
            .set_modified(time)
            .unwrap();
    }

    #[test]
    fn plans_the_game_its_media_and_its_systems_save_folders_in_the_same_layout_locally() {
        let plan = plan_install(
            &rom("/Volumes/SSD/Emulation/roms/snes/Super Metroid.sfc", "snes"),
            EmulatorId::Retroarch,
            "/Volumes/SSD/Emulation",
            "/Users/pawan/Pocketsync",
        );
        assert_eq!(
            plan.rom,
            (
                "/Volumes/SSD/Emulation/roms/snes/Super Metroid.sfc".into(),
                "/Users/pawan/Pocketsync/roms/snes/Super Metroid.sfc".into()
            )
        );
        assert_eq!(
            plan.bios,
            (
                "/Volumes/SSD/Emulation/bios".into(),
                "/Users/pawan/Pocketsync/bios".into()
            )
        );
        assert_eq!(
            plan.media[0],
            (
                "/Volumes/SSD/Emulation/media/snes/covers/Super Metroid.png".into(),
                "/Users/pawan/Pocketsync/media/snes/covers/Super Metroid.png".into()
            )
        );
        assert_eq!(plan.media.len(), 3);
        assert_eq!(
            plan.saves,
            vec![
                SaveFolder {
                    library: "/Volumes/SSD/Emulation/saves/retroarch/snes".into(),
                    local: "/Users/pawan/Pocketsync/saves/retroarch/snes".into(),
                },
                SaveFolder {
                    library: "/Volumes/SSD/Emulation/states/retroarch/snes".into(),
                    local: "/Users/pawan/Pocketsync/states/retroarch/snes".into(),
                },
            ]
        );
    }

    #[test]
    fn installs_a_game_with_bios_cover_and_saves_and_removes_only_the_local_copy() {
        let temp = tempfile::tempdir().unwrap();
        let library = temp.path().join("Emulation");
        let local = temp.path().join("Pocketsync");
        let (library_root, local_root) = (library.to_str().unwrap(), local.to_str().unwrap());
        let game = library.join("roms/psx/Crash.chd");
        write(&game, "game");
        write(&library.join("bios/scph5501.bin"), "bios");
        write(&library.join("media/psx/covers/Crash.png"), "cover");
        write(&library.join("saves/retroarch/psx/Crash.srm"), "save");
        let rom = rom(game.to_str().unwrap(), "psx");

        let plan = plan_install(&rom, EmulatorId::Retroarch, library_root, local_root);
        run_install(&plan, library_root).unwrap();
        run_install(&plan, library_root).unwrap();

        let copy = installed_copy(&rom, local_root).expect("installed");
        assert_eq!(fs::read_to_string(&copy).unwrap(), "game");
        assert_eq!(
            fs::read_to_string(local.join("bios/scph5501.bin")).unwrap(),
            "bios"
        );
        assert_eq!(
            fs::read_to_string(local.join("media/psx/covers/Crash.png")).unwrap(),
            "cover"
        );
        assert_eq!(
            fs::read_to_string(local.join("saves/retroarch/psx/Crash.srm")).unwrap(),
            "save"
        );

        remove(&rom, local_root).unwrap();
        assert_eq!(installed_copy(&rom, local_root), None);
        assert!(!local.join("media/psx/covers/Crash.png").exists());
        assert!(local.join("saves/retroarch/psx/Crash.srm").exists());
        assert!(game.exists(), "the library's file stays");
        remove(&rom, local_root).unwrap();
    }

    #[test]
    fn save_sync_keeps_the_newest_copy_of_each_file_on_both_sides() {
        let temp = tempfile::tempdir().unwrap();
        let library = temp.path().join("Emulation");
        let local = temp.path().join("Pocketsync");
        let folders = save_folders(
            library.to_str().unwrap(),
            local.to_str().unwrap(),
            EmulatorId::Retroarch,
            "gba",
        );
        let saves = |root: &Path, name: &str| root.join("saves/retroarch/gba").join(name);
        write(&saves(&library, "Zelda.srm"), "old");
        age(&saves(&library, "Zelda.srm"), 60);
        write(&saves(&local, "Zelda.srm"), "played on the Mac");
        write(&saves(&library, "Metroid.srm"), "played on the Deck");
        write(&saves(&local, "Metroid.srm"), "older");
        age(&saves(&local, "Metroid.srm"), 60);

        sync_saves(&folders, library.to_str().unwrap()).unwrap();

        for root in [&library, &local] {
            assert_eq!(
                fs::read_to_string(saves(root, "Zelda.srm")).unwrap(),
                "played on the Mac"
            );
            assert_eq!(
                fs::read_to_string(saves(root, "Metroid.srm")).unwrap(),
                "played on the Deck"
            );
        }
    }

    #[test]
    fn save_sync_waits_while_the_library_drive_is_unplugged() {
        let temp = tempfile::tempdir().unwrap();
        let local = temp.path().join("Pocketsync");
        let library = temp.path().join("missing/Emulation");
        write(&local.join("saves/retroarch/gba/Zelda.srm"), "save");
        let folders = save_folders(
            library.to_str().unwrap(),
            local.to_str().unwrap(),
            EmulatorId::Retroarch,
            "gba",
        );
        sync_saves(&folders, library.to_str().unwrap()).unwrap();
        assert!(!library.exists());
    }
}
