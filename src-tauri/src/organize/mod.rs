//! Organize: moves the files of the library folder into the library standard
//! (`roms/<ES-DE system>/`, `bios/`, `saves/<emulator>/<system>/`, `states/<emulator>/<system>/`).
//!
//! It runs in two steps. [`plan`] reads the folder and changes nothing. [`apply`] carries out a
//! plan the user confirmed, one game at a time, with renames on the same volume only. Each move
//! is written to `pocketsync/organize/<id>.jsonl` before it happens, so [`undo`] can put every
//! file back even after a crash. Nothing is ever deleted, and a file that would land on another
//! stays where it is.

pub mod discs;
mod names;

use std::collections::{BTreeSet, HashMap, HashSet};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

use crate::{archive, import, systems};

/// Top-level folders that are already the standard, or that EmuDeck owns.
const RESERVED_TOP_LEVEL: &[&str] = &[
    "bios",
    "saves",
    "states",
    "media",
    "pocketsync",
    "tools",
    "storage",
    "hdpacks",
];
const LOG_DIR: &[&str] = &["pocketsync", "organize"];
const LOG_EXT: &str = ".jsonl";
const UNDONE_EXT: &str = ".undone.jsonl";
const MAX_LISTED_UNKNOWN: usize = 500;
const MAX_DESCRIPTOR_BYTES: u64 = 1024 * 1024;
const SAVE_EMULATOR: &str = "retroarch";

/// Firmware files emulators look for by exact name in their BIOS folder.
pub(crate) const BIOS_FILES: &[&str] = &[
    "scph1001.bin",
    "scph5500.bin",
    "scph5501.bin",
    "scph5502.bin",
    "scph7001.bin",
    "scph7502.bin",
    "scph101.bin",
    "psxonpsp660.bin",
    "gba_bios.bin",
    "gb_bios.bin",
    "gbc_bios.bin",
    "sgb_bios.bin",
    "bios7.bin",
    "bios9.bin",
    "firmware.bin",
    "dsi_bios7.bin",
    "dsi_bios9.bin",
    "dsi_firmware.bin",
    "dsi_nand.bin",
    "syscard1.pce",
    "syscard2.pce",
    "syscard3.pce",
    "gexpress.pce",
    "lynxboot.img",
    "bios_cd_e.bin",
    "bios_cd_j.bin",
    "bios_cd_u.bin",
    "bios_md.bin",
    "bios_e.sms",
    "bios_j.sms",
    "bios_u.sms",
    "bios.gg",
    "dc_boot.bin",
    "dc_flash.bin",
    "sega_101.bin",
    "mpr-17933.bin",
    "saturn_bios.bin",
    "5200.rom",
    "7800 bios (u).rom",
    "msx.rom",
    "msx2.rom",
    "msx2ext.rom",
    "msx2p.rom",
    "msx2pext.rom",
    "disk.rom",
    "fmpac.rom",
    "kanji.rom",
    "panafz10.bin",
    "panafz1.bin",
    "goldstar.bin",
    "nes_disksys.rom",
    "disksys.rom",
    "bios.min",
    "gp32.bin",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum UnitKind {
    Game,
    Bios,
}

/// One file's move, as `/`-separated paths relative to the library folder.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FileMove {
    pub from: String,
    pub to: String,
}

/// Files that move together: a game with its tracks, discs, saves and media, or one BIOS file.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlannedUnit {
    pub kind: UnitKind,
    pub system: Option<String>,
    pub moves: Vec<FileMove>,
    pub renamed: bool,
}

/// A file Organize recognised but will leave where it is, and why.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LeftInPlace {
    pub path: String,
    pub reason: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizePlan {
    pub id: String,
    pub root: String,
    pub units: Vec<PlannedUnit>,
    /// Games and BIOS files already where the standard puts them.
    pub in_place: usize,
    pub left: Vec<LeftInPlace>,
    /// Files Organize can't place, at most [`MAX_LISTED_UNKNOWN`] of them.
    pub unknown: Vec<String>,
    pub unknown_count: usize,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizeResult {
    pub moved_files: usize,
    pub moved_units: usize,
    pub failed: Vec<LeftInPlace>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoResult {
    pub restored: usize,
    /// Moves that could not be reversed because a file was moved or replaced since.
    pub skipped: Vec<String>,
}

/// The latest organize run that can still be undone.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LastOrganize {
    pub id: String,
    pub files: usize,
    pub at: i64,
}

/// A file found under the library folder.
struct Found {
    rel: String,
    name: String,
    dir: String,
    folder_system: Option<&'static str>,
    /// The file's folder below its nearest system folder, kept when the game moves, so games
    /// a user sorted into subfolders stay sorted.
    under_system: String,
}

fn join(base: &str, part: &str) -> String {
    match (base.is_empty(), part.is_empty()) {
        (true, _) => part.to_string(),
        (_, true) => base.to_string(),
        _ => format!("{base}/{part}"),
    }
}

fn parent(rel: &str) -> &str {
    rel.rsplit_once('/').map_or("", |(dir, _)| dir)
}

fn file_name(rel: &str) -> &str {
    rel.rsplit_once('/').map_or(rel, |(_, name)| name)
}

fn stem(name: &str) -> &str {
    name.rsplit_once('.')
        .filter(|(stem, _)| !stem.is_empty())
        .map_or(name, |(stem, _)| stem)
}

/// The OS path of a `/`-separated path under the library folder.
pub fn absolute(root: &Path, rel: &str) -> PathBuf {
    rel.split('/')
        .filter(|part| !part.is_empty())
        .fold(root.to_path_buf(), |path, part| path.join(part))
}

fn walk(root: &Path, dir: &str, nearest: Option<&'static str>, under: &str, out: &mut Vec<Found>) {
    let Ok(entries) = fs::read_dir(absolute(root, dir)) else {
        return;
    };
    let mut names: Vec<String> = entries
        .filter_map(Result::ok)
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .collect();
    names.sort();
    for name in names {
        if name.starts_with('.') {
            continue;
        }
        if dir.is_empty() && RESERVED_TOP_LEVEL.contains(&name.to_lowercase().as_str()) {
            continue;
        }
        let rel = join(dir, &name);
        let Ok(metadata) = fs::symlink_metadata(absolute(root, &rel)) else {
            continue;
        };
        if metadata.is_dir() {
            match systems::system_for_folder(&name) {
                Some(system) => walk(root, &rel, Some(system), "", out),
                // Folders above the first system folder are the user's own sorting, such as
                // `Downloads/`, and aren't carried into `roms/`.
                None if nearest.is_none() => walk(root, &rel, None, "", out),
                None => walk(root, &rel, nearest, &join(under, &name), out),
            }
        } else if metadata.is_file() {
            out.push(Found {
                rel,
                name,
                dir: dir.to_string(),
                folder_system: nearest,
                under_system: under.to_string(),
            });
        }
    }
}

/// Resolves `member` against `dir`, or `None` when it climbs out of `dir`.
fn resolve_member(dir: &str, member: &str) -> Option<String> {
    let mut parts: Vec<&str> = Vec::new();
    for part in member.split('/') {
        match part {
            "" | "." => {}
            ".." => return None,
            part => parts.push(part),
        }
    }
    Some(join(dir, &parts.join("/")))
}

/// A game and the files it can't be separated from, as indexes into the found files.
struct Group {
    primary: usize,
    members: Vec<usize>,
    /// A descriptor names a file outside its own folder, so moving it would break the game.
    escapes_folder: bool,
}

fn group_files(root: &Path, found: &[Found]) -> Vec<Group> {
    let index: HashMap<String, usize> = found
        .iter()
        .enumerate()
        .map(|(i, file)| (file.rel.to_lowercase(), i))
        .collect();
    let mut claimed = vec![false; found.len()];
    let mut groups = Vec::new();

    let descriptors_first = found
        .iter()
        .enumerate()
        .filter(|(_, file)| systems::extension(&file.name) == ".m3u")
        .chain(found.iter().enumerate().filter(|(_, file)| {
            let ext = systems::extension(&file.name);
            ext != ".m3u" && discs::is_descriptor(&ext)
        }))
        .map(|(i, _)| i)
        .collect::<Vec<_>>();

    for primary in descriptors_first {
        if claimed[primary] {
            continue;
        }
        claimed[primary] = true;
        let mut group = Group {
            primary,
            members: Vec::new(),
            escapes_folder: false,
        };
        let mut pending = vec![primary];
        while let Some(descriptor) = pending.pop() {
            let file = &found[descriptor];
            let ext = systems::extension(&file.name);
            if !discs::is_descriptor(&ext) {
                continue;
            }
            let path = absolute(root, &file.rel);
            let too_big = fs::metadata(&path).map_or(true, |m| m.len() > MAX_DESCRIPTOR_BYTES);
            let contents = if too_big {
                String::new()
            } else {
                fs::read(&path)
                    .map(|bytes| String::from_utf8_lossy(&bytes).into_owned())
                    .unwrap_or_default()
            };
            for member in discs::descriptor_members(&ext, &contents, &file.name) {
                let Some(rel) = resolve_member(&file.dir, &member) else {
                    group.escapes_folder = true;
                    continue;
                };
                let Some(&i) = index.get(&rel.to_lowercase()) else {
                    continue;
                };
                if claimed[i] {
                    continue;
                }
                claimed[i] = true;
                group.members.push(i);
                pending.push(i);
            }
        }
        groups.push(group);
    }

    for (i, taken) in claimed.iter().enumerate() {
        if !taken {
            groups.push(Group {
                primary: i,
                members: Vec::new(),
                escapes_folder: false,
            });
        }
    }
    groups
}

fn is_save(name: &str) -> bool {
    matches!(systems::extension(name).as_str(), ".srm" | ".sav")
}

/// `Game.state`, `Game.state3` and `Game.state.auto`, RetroArch's save state names.
fn state_stem(name: &str) -> Option<&str> {
    let lower = name.to_lowercase();
    let at = lower.rfind(".state")?;
    let rest = &lower[at + ".state".len()..];
    let is_state = rest.is_empty()
        || rest == ".auto"
        || (!rest.is_empty() && rest.chars().all(|c| c.is_ascii_digit()));
    is_state.then(|| &name[..at])
}

/// The system of a single file, from its archive contents, extension or disc header.
fn file_system(root: &Path, file: &Found) -> Option<&'static str> {
    let ext = systems::extension(&file.name);
    let path = absolute(root, &file.rel);
    if ext == ".zip" || ext == ".7z" {
        if file.folder_system == Some(systems::ARCADE) {
            return Some(systems::ARCADE);
        }
        let names = archive::entry_names(&path).ok()?;
        let mut roms = names
            .iter()
            .filter_map(|name| systems::classify_rom_file(name, file.folder_system));
        return match (roms.next(), roms.next()) {
            (Some(system), None) => Some(system),
            _ => None,
        };
    }
    systems::classify_rom_file(&file.name, file.folder_system).or_else(|| {
        matches!(ext.as_str(), ".iso" | ".gcm" | ".rvz")
            .then(|| discs::disc_system(&path))
            .flatten()
    })
}

fn group_system(
    root: &Path,
    found: &[Found],
    group: &Group,
    db_systems: &HashMap<String, String>,
) -> Option<&'static str> {
    let files = || std::iter::once(group.primary).chain(group.members.iter().copied());
    let from_db = files().find_map(|i| {
        let key = absolute(root, &found[i].rel).to_string_lossy().into_owned();
        db_systems
            .get(&key)
            .and_then(|code| systems::codes().find(|known| known == code))
    });
    if from_db.is_some() {
        return from_db;
    }
    let primary = &found[group.primary];
    if !discs::is_descriptor(&systems::extension(&primary.name)) {
        return file_system(root, primary);
    }
    // A descriptor's own extension says little (`.m3u` is also an MSX playlist), so its folder
    // or its discs decide.
    primary.folder_system.or_else(|| {
        group
            .members
            .iter()
            .find_map(|&i| file_system(root, &found[i]))
    })
}

/// Saves, states and media already in the standard folders, named after the game's file, so a
/// renamed game keeps them.
fn sidecar_moves(root: &Path, system: &str, old_stem: &str, new_stem: &str) -> Vec<FileMove> {
    let esde = systems::esde_folder(system);
    let mut dirs = BTreeSet::new();
    collect_dirs(root, &join("media", esde), &mut dirs);
    for tree in ["saves", "states"] {
        let Ok(emulators) = fs::read_dir(absolute(root, tree)) else {
            continue;
        };
        for emulator in emulators.filter_map(Result::ok) {
            let emulator = emulator.file_name().to_string_lossy().into_owned();
            for folder in [system, esde] {
                dirs.insert(join(&join(tree, &emulator), folder));
            }
        }
    }
    let prefix = format!("{old_stem}.");
    let mut moves = Vec::new();
    for dir in dirs {
        let Ok(entries) = fs::read_dir(absolute(root, &dir)) else {
            continue;
        };
        let mut names: Vec<String> = entries
            .filter_map(Result::ok)
            .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
            .map(|entry| entry.file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        for name in names {
            let Some(rest) = name.strip_prefix(&prefix) else {
                continue;
            };
            if rest.contains(char::is_whitespace) {
                continue;
            }
            moves.push(FileMove {
                from: join(&dir, &name),
                to: join(&dir, &format!("{new_stem}.{rest}")),
            });
        }
    }
    moves
}

fn collect_dirs(root: &Path, dir: &str, out: &mut BTreeSet<String>) {
    let Ok(entries) = fs::read_dir(absolute(root, dir)) else {
        return;
    };
    out.insert(dir.to_string());
    for entry in entries.filter_map(Result::ok) {
        if entry.file_type().is_ok_and(|kind| kind.is_dir()) {
            let name = entry.file_name().to_string_lossy().into_owned();
            collect_dirs(root, &join(dir, &name), out);
        }
    }
}

/// Two paths that name one file, such as `GB/a.gb` and `gb/a.gb` on a case-insensitive disk.
fn same_file(a: &Path, b: &Path) -> bool {
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        match (fs::metadata(a), fs::metadata(b)) {
            (Ok(a), Ok(b)) => a.dev() == b.dev() && a.ino() == b.ino(),
            _ => false,
        }
    }
    #[cfg(not(unix))]
    {
        match (fs::canonicalize(a), fs::canonicalize(b)) {
            (Ok(a), Ok(b)) => a == b,
            _ => false,
        }
    }
}

fn identical(a: &Path, b: &Path) -> bool {
    let sizes = (fs::metadata(a), fs::metadata(b));
    let (Ok(a_meta), Ok(b_meta)) = sizes else {
        return false;
    };
    if a_meta.len() != b_meta.len() {
        return false;
    }
    match (import::hash_file(a), import::hash_file(b)) {
        (Ok(a), Ok(b)) => a.md5 == b.md5,
        _ => false,
    }
}

/// Reads the library folder and works out where each game, its companion files and each BIOS
/// file belong. Changes nothing on disk.
pub fn plan(
    root: &Path,
    db_systems: &HashMap<String, String>,
    rename: bool,
    id: String,
) -> OrganizePlan {
    let mut found = Vec::new();
    walk(root, "", None, "", &mut found);
    let groups = group_files(root, &found);

    let mut unknown = Vec::new();
    let mut left = Vec::new();
    let mut in_place = 0;
    let mut drafts: Vec<(PlannedUnit, usize)> = Vec::new();
    let mut saves_and_states = Vec::new();

    for group in &groups {
        let primary = &found[group.primary];
        let bios_place = group
            .members
            .is_empty()
            .then(|| crate::system_files::library_place(&primary.name))
            .flatten();
        if let Some(place) = bios_place {
            drafts.push((
                PlannedUnit {
                    kind: UnitKind::Bios,
                    system: None,
                    moves: vec![FileMove {
                        from: primary.rel.clone(),
                        to: join("bios", &place),
                    }],
                    renamed: false,
                },
                group.primary,
            ));
            continue;
        }
        if group.members.is_empty()
            && (is_save(&primary.name) || state_stem(&primary.name).is_some())
        {
            saves_and_states.push(group.primary);
            continue;
        }
        let Some(system) = group_system(root, &found, group, db_systems) else {
            unknown.extend(
                std::iter::once(group.primary)
                    .chain(group.members.iter().copied())
                    .map(|i| found[i].rel.clone()),
            );
            continue;
        };
        if group.escapes_folder {
            left.push(LeftInPlace {
                path: primary.rel.clone(),
                reason: "It lists files outside its own folder".to_string(),
            });
            continue;
        }

        let target_dir = join(
            &join("roms", systems::esde_folder(system)),
            &primary.under_system,
        );
        // A descriptor names its tracks and discs by filename, so only lone files are renamed.
        let tidy = rename
            && group.members.is_empty()
            && !discs::is_descriptor(&systems::extension(&primary.name))
            && system != systems::ARCADE;
        let new_name = if tidy {
            names::tidy_filename(&primary.name)
        } else {
            primary.name.clone()
        };
        let mut moves = vec![FileMove {
            from: primary.rel.clone(),
            to: join(&target_dir, &new_name),
        }];
        for &member in &group.members {
            let file = &found[member];
            let below = file
                .rel
                .strip_prefix(&primary.dir)
                .map(|rest| rest.trim_start_matches('/'))
                .unwrap_or(&file.name);
            moves.push(FileMove {
                from: file.rel.clone(),
                to: join(&target_dir, below),
            });
        }
        let renamed = new_name != primary.name;
        if renamed {
            moves.extend(sidecar_moves(
                root,
                system,
                stem(&primary.name),
                stem(&new_name),
            ));
        }
        drafts.push((
            PlannedUnit {
                kind: UnitKind::Game,
                system: Some(system.to_string()),
                moves,
                renamed,
            },
            group.primary,
        ));
    }

    // A save or state next to a game, with the game's name, moves with that game.
    let game_by_stem: HashMap<(String, String), usize> = drafts
        .iter()
        .enumerate()
        .filter(|(_, (unit, _))| unit.kind == UnitKind::Game)
        .map(|(at, (_, primary))| {
            let file = &found[*primary];
            ((file.dir.clone(), stem(&file.name).to_string()), at)
        })
        .collect();
    for i in saves_and_states {
        let file = &found[i];
        let (tree, file_stem) = match state_stem(&file.name) {
            Some(file_stem) => ("states", file_stem),
            None => ("saves", stem(&file.name)),
        };
        let Some(&at) = game_by_stem.get(&(file.dir.clone(), file_stem.to_string())) else {
            unknown.push(file.rel.clone());
            continue;
        };
        let (unit, _) = &mut drafts[at];
        let system = unit.system.clone().unwrap_or_default();
        let new_stem = stem(file_name(&unit.moves[0].to)).to_string();
        let suffix = &file.name[file_stem.len()..];
        unit.moves.push(FileMove {
            from: file.rel.clone(),
            to: join(
                &join(&join(tree, SAVE_EMULATOR), &system),
                &format!("{new_stem}{suffix}"),
            ),
        });
    }

    let mut targets: HashSet<String> = HashSet::new();
    let mut units = Vec::new();
    for (mut unit, _) in drafts {
        unit.moves.retain(|mv| {
            mv.from != mv.to && !same_file(&absolute(root, &mv.from), &absolute(root, &mv.to))
        });
        if unit.moves.is_empty() {
            in_place += 1;
            continue;
        }
        let blocked = unit.moves.iter().find_map(|mv| {
            let to = absolute(root, &mv.to);
            if targets.contains(&mv.to.to_lowercase()) {
                return Some(format!("Another file in this plan also goes to {}", mv.to));
            }
            if fs::symlink_metadata(&to).is_err() {
                return None;
            }
            if unit.moves.len() == 1 && identical(&absolute(root, &mv.from), &to) {
                return Some(format!("An identical copy is already at {}", mv.to));
            }
            Some(format!("Another file is already at {}", mv.to))
        });
        if let Some(reason) = blocked {
            left.push(LeftInPlace {
                path: unit.moves[0].from.clone(),
                reason,
            });
            continue;
        }
        for mv in &unit.moves {
            targets.insert(mv.to.to_lowercase());
        }
        units.push(unit);
    }
    units.sort_by(|a, b| {
        (a.kind != UnitKind::Bios, &a.system, &a.moves[0].from).cmp(&(
            b.kind != UnitKind::Bios,
            &b.system,
            &b.moves[0].from,
        ))
    });

    let unknown_count = unknown.len();
    unknown.truncate(MAX_LISTED_UNKNOWN);
    OrganizePlan {
        id,
        root: root.to_string_lossy().into_owned(),
        units,
        in_place,
        left,
        unknown,
        unknown_count,
    }
}

/// The `roms` rows' systems by file path, so files already imported keep their verified system.
pub fn db_systems(conn: &Connection) -> rusqlite::Result<HashMap<String, String>> {
    let mut stmt = conn.prepare("SELECT filePath, system FROM roms")?;
    let rows = stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
    rows.collect()
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}

/// Points the library row of a moved file at its new path.
fn update_row(conn: &Connection, from: &Path, to: &Path) -> rusqlite::Result<usize> {
    let new_name = to
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    conn.execute(
        "UPDATE roms SET filePath = ?2,
                         romFilename = CASE WHEN romFilename = filename THEN ?3 ELSE romFilename END,
                         filename = ?3, updatedAt = ?4
         WHERE filePath = ?1",
        params![
            from.to_string_lossy(),
            to.to_string_lossy(),
            new_name,
            now_ms()
        ],
    )
}

fn log_dir(root: &Path) -> PathBuf {
    LOG_DIR
        .iter()
        .fold(root.to_path_buf(), |path, part| path.join(part))
}

fn append_log(log: &mut fs::File, mv: &FileMove) -> std::io::Result<()> {
    let line = serde_json::to_string(mv).expect("moves serialize");
    writeln!(log, "{line}")?;
    log.sync_data()
}

/// Removes folders a move left empty, up to the library folder. Only empty folders go.
fn prune_empty_dirs(root: &Path, rels: impl IntoIterator<Item = String>) {
    let mut dirs: Vec<String> = rels
        .into_iter()
        .map(|rel| parent(&rel).to_string())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect();
    dirs.sort_by_key(|dir| std::cmp::Reverse(dir.matches('/').count()));
    for dir in dirs {
        let mut current = dir.as_str();
        while !current.is_empty() {
            if fs::remove_dir(absolute(root, current)).is_err() {
                break;
            }
            current = parent(current);
        }
    }
}

fn move_file(root: &Path, mv: &FileMove) -> std::io::Result<()> {
    let to = absolute(root, &mv.to);
    if let Some(dir) = to.parent() {
        fs::create_dir_all(dir)?;
    }
    fs::rename(absolute(root, &mv.from), to)
}

fn changed_since_preview(root: &Path, unit: &PlannedUnit) -> Option<String> {
    for mv in &unit.moves {
        let from = absolute(root, &mv.from);
        if fs::symlink_metadata(&from).is_err() {
            return Some(format!("{} is gone since the preview", mv.from));
        }
        let to = absolute(root, &mv.to);
        if fs::symlink_metadata(&to).is_ok() && !same_file(&from, &to) {
            return Some(format!("A file appeared at {} since the preview", mv.to));
        }
    }
    None
}

/// Carries out a confirmed plan. A game whose files can't all move goes back to how it was.
pub fn apply(
    root: &Path,
    plan: &OrganizePlan,
    conn: &Connection,
) -> std::io::Result<OrganizeResult> {
    let mut result = OrganizeResult {
        moved_files: 0,
        moved_units: 0,
        failed: Vec::new(),
    };
    if plan.units.is_empty() {
        return Ok(result);
    }
    fs::create_dir_all(log_dir(root))?;
    let mut log = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_dir(root).join(format!("{}{LOG_EXT}", plan.id)))?;
    let mut emptied = Vec::new();

    for unit in &plan.units {
        if let Some(reason) = changed_since_preview(root, unit) {
            result.failed.push(LeftInPlace {
                path: unit.moves[0].from.clone(),
                reason,
            });
            continue;
        }
        let mut done: Vec<&FileMove> = Vec::new();
        let mut error = None;
        for mv in &unit.moves {
            if let Err(err) = append_log(&mut log, mv).and_then(|()| move_file(root, mv)) {
                error = Some(err);
                break;
            }
            done.push(mv);
        }
        if let Some(err) = error {
            for mv in done.iter().rev() {
                let _ = fs::rename(absolute(root, &mv.to), absolute(root, &mv.from));
            }
            prune_empty_dirs(root, done.iter().map(|mv| mv.to.clone()));
            result.failed.push(LeftInPlace {
                path: unit.moves[0].from.clone(),
                reason: format!("Couldn't move it: {err}"),
            });
            continue;
        }
        for mv in &done {
            if let Err(err) = update_row(conn, &absolute(root, &mv.from), &absolute(root, &mv.to)) {
                log::error!("Couldn't update the library row for {}: {err}", mv.from);
            }
            emptied.push(mv.from.clone());
        }
        result.moved_files += done.len();
        result.moved_units += 1;
    }
    prune_empty_dirs(root, emptied);
    Ok(result)
}

fn latest_log(root: &Path) -> Option<(String, PathBuf)> {
    let entries = fs::read_dir(log_dir(root)).ok()?;
    entries
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            let id = name.strip_suffix(LOG_EXT)?;
            if name.ends_with(UNDONE_EXT) || id.parse::<i64>().is_err() {
                return None;
            }
            Some((id.to_string(), entry.path()))
        })
        .max_by_key(|(id, _)| id.parse::<i64>().unwrap_or_default())
}

fn read_log(path: &Path) -> Vec<FileMove> {
    fs::read_to_string(path)
        .unwrap_or_default()
        .lines()
        .filter_map(|line| serde_json::from_str(line).ok())
        .collect()
}

pub fn last(root: &Path) -> Option<LastOrganize> {
    let (id, path) = latest_log(root)?;
    let files = read_log(&path)
        .iter()
        .filter(|mv| fs::symlink_metadata(absolute(root, &mv.to)).is_ok())
        .count();
    Some(LastOrganize {
        at: id.parse().unwrap_or_default(),
        id,
        files,
    })
}

/// Puts back every file the latest run moved, newest first. A move whose file has since been
/// moved again, or whose old place is taken, is skipped rather than forced.
pub fn undo(root: &Path, conn: &Connection) -> std::io::Result<UndoResult> {
    let mut result = UndoResult {
        restored: 0,
        skipped: Vec::new(),
    };
    let Some((id, path)) = latest_log(root) else {
        return Ok(result);
    };
    let mut emptied = Vec::new();
    for mv in read_log(&path).into_iter().rev() {
        let from = absolute(root, &mv.from);
        let to = absolute(root, &mv.to);
        let moved = fs::symlink_metadata(&to).is_ok();
        let back_is_free = fs::symlink_metadata(&from).is_err();
        match (moved, back_is_free) {
            (true, true) => {}
            // The move never happened, or was rolled back when its game failed.
            (false, false) => continue,
            _ => {
                result.skipped.push(mv.from.clone());
                continue;
            }
        }
        let back = FileMove {
            from: mv.to.clone(),
            to: mv.from.clone(),
        };
        match move_file(root, &back) {
            Ok(()) => {
                if let Err(err) = update_row(conn, &to, &from) {
                    log::error!("Couldn't update the library row for {}: {err}", mv.to);
                }
                emptied.push(mv.to.clone());
                result.restored += 1;
            }
            Err(err) => result.skipped.push(format!("{} ({err})", mv.from)),
        }
    }
    prune_empty_dirs(root, emptied);
    fs::rename(&path, log_dir(root).join(format!("{id}{UNDONE_EXT}")))?;
    Ok(result)
}

#[cfg(test)]
mod tests;
