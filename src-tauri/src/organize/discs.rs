//! What a disc image's own bytes say about its system, and which files a multi-file game's
//! descriptor (`.cue`, `.gdi`, `.ccd`, `.m3u`) holds together.

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

const GAMECUBE_MAGIC: u32 = 0xC233_9F3D;
const WII_MAGIC: u32 = 0x5D1C_9EA3;
const SECTOR: u64 = 2048;
const MAX_DIRECTORY_BYTES: u32 = 64 * 1024;

fn read_at(file: &mut File, offset: u64, len: usize) -> Option<Vec<u8>> {
    file.seek(SeekFrom::Start(offset)).ok()?;
    let mut buffer = vec![0; len];
    file.read_exact(&mut buffer).ok()?;
    Some(buffer)
}

fn u32_be(bytes: &[u8], at: usize) -> u32 {
    u32::from_be_bytes(bytes[at..at + 4].try_into().unwrap())
}

fn u32_le(bytes: &[u8], at: usize) -> u32 {
    u32::from_le_bytes(bytes[at..at + 4].try_into().unwrap())
}

/// The system an `.iso`, `.gcm` or `.rvz` image was made for, from its header, for images whose
/// extension several systems share.
pub fn disc_system(path: &Path) -> Option<&'static str> {
    let mut file = File::open(path).ok()?;
    let head = read_at(&mut file, 0, 0x4c)?;
    // RVZ and WIA keep the disc type (1 GameCube, 2 Wii) right after their 0x48-byte file header.
    if &head[..3] == b"RVZ" || &head[..3] == b"WIA" {
        return match u32_be(&head, 0x48) {
            1 => Some("gc"),
            2 => Some("wii"),
            _ => None,
        };
    }
    if u32_be(&head, 0x1c) == GAMECUBE_MAGIC {
        return Some("gc");
    }
    if u32_be(&head, 0x18) == WII_MAGIC {
        return Some("wii");
    }
    playstation_system(&mut file)
}

/// Sony discs are ISO 9660. PSP discs name themselves in the volume descriptor; PS1 and PS2
/// discs both say `PLAYSTATION` there and differ in `SYSTEM.CNF`, where only PS2 boots `BOOT2`.
fn playstation_system(file: &mut File) -> Option<&'static str> {
    let descriptor = read_at(file, 16 * SECTOR, SECTOR as usize)?;
    if &descriptor[1..6] != b"CD001" {
        return None;
    }
    let system_id = &descriptor[8..40];
    if system_id.starts_with(b"PSP GAME") {
        return Some("psp");
    }
    if !system_id.starts_with(b"PLAYSTATION") {
        return None;
    }
    let root = &descriptor[156..190];
    let directory = read_at(
        file,
        u64::from(u32_le(root, 2)) * SECTOR,
        u32_le(root, 10).min(MAX_DIRECTORY_BYTES) as usize,
    )?;
    let (extent, size) = find_in_directory(&directory, b"SYSTEM.CNF")?;
    let config = read_at(file, u64::from(extent) * SECTOR, size.min(2048) as usize)?;
    let config = String::from_utf8_lossy(&config);
    if config.contains("BOOT2") {
        Some("ps2")
    } else if config.contains("BOOT") {
        Some("psx")
    } else {
        None
    }
}

fn find_in_directory(directory: &[u8], wanted: &[u8]) -> Option<(u32, u32)> {
    let mut at = 0;
    while at + 33 < directory.len() {
        let record_len = directory[at] as usize;
        if record_len == 0 {
            // Records never cross a sector, so a zero length pads to the next one.
            at = (at / SECTOR as usize + 1) * SECTOR as usize;
            continue;
        }
        let record = directory.get(at..at + record_len)?;
        let name_len = record[32] as usize;
        let name = record.get(33..33 + name_len)?;
        let bare = name.split(|&byte| byte == b';').next().unwrap_or(name);
        if bare.eq_ignore_ascii_case(wanted) {
            return Some((u32_le(record, 2), u32_le(record, 10)));
        }
        at += record_len;
    }
    None
}

/// Descriptors whose listed files belong to one game. `.m3u` lists discs, the others tracks.
pub fn is_descriptor(ext: &str) -> bool {
    matches!(ext, ".m3u" | ".cue" | ".gdi" | ".ccd")
}

/// The files a descriptor names, as paths relative to the descriptor's folder, in its order.
pub fn descriptor_members(ext: &str, contents: &str, descriptor_name: &str) -> Vec<String> {
    match ext {
        ".m3u" => contents
            .lines()
            .map(str::trim)
            .filter(|line| !line.is_empty() && !line.starts_with('#'))
            .map(normalize)
            .collect(),
        ".cue" => contents
            .lines()
            .filter_map(|line| {
                let line = line.trim();
                let rest = line
                    .get(..5)
                    .filter(|keyword| keyword.eq_ignore_ascii_case("FILE "))
                    .map(|_| line[5..].trim())?;
                Some(normalize(&cue_file_name(rest)))
            })
            .collect(),
        ".gdi" => contents
            .lines()
            .skip(1)
            .filter_map(gdi_track_file)
            .map(|name| normalize(&name))
            .collect(),
        ".ccd" => {
            let stem = descriptor_name
                .rsplit_once('.')
                .map_or(descriptor_name, |(stem, _)| stem);
            ["img", "sub"]
                .iter()
                .map(|ext| format!("{stem}.{ext}"))
                .collect()
        }
        _ => Vec::new(),
    }
}

fn normalize(path: &str) -> String {
    path.replace('\\', "/")
}

/// `"Track 01.bin" BINARY` or `track01.bin BINARY`.
fn cue_file_name(rest: &str) -> String {
    if let Some(quoted) = rest.strip_prefix('"') {
        return quoted.split('"').next().unwrap_or_default().to_string();
    }
    rest.rsplit_once(' ')
        .map_or(rest, |(name, _)| name)
        .to_string()
}

/// `3 45000 4 2352 "track 03.bin" 0`: the fifth field, which may be quoted.
fn gdi_track_file(line: &str) -> Option<String> {
    let line = line.trim();
    let mut fields = line.splitn(5, char::is_whitespace);
    for _ in 0..4 {
        fields.next()?;
    }
    let rest = fields.next()?.trim_start();
    if let Some(quoted) = rest.strip_prefix('"') {
        return quoted.split('"').next().map(str::to_string);
    }
    rest.split_whitespace().next().map(str::to_string)
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// A minimal ISO 9660 image whose root directory holds one `SYSTEM.CNF`.
    pub fn playstation_iso(system_cnf: &str, system_id: &str) -> Vec<u8> {
        let mut image = vec![0u8; 20 * SECTOR as usize];
        let descriptor = 16 * SECTOR as usize;
        image[descriptor] = 1;
        image[descriptor + 1..descriptor + 6].copy_from_slice(b"CD001");
        let id = format!("{system_id:<32}");
        image[descriptor + 8..descriptor + 40].copy_from_slice(id.as_bytes());
        let root = descriptor + 156;
        image[root + 2..root + 6].copy_from_slice(&18u32.to_le_bytes());
        image[root + 10..root + 14].copy_from_slice(&(SECTOR as u32).to_le_bytes());

        let directory = 18 * SECTOR as usize;
        let name = b"SYSTEM.CNF;1";
        let record_len = 33 + name.len() + 1;
        image[directory] = record_len as u8;
        image[directory + 2..directory + 6].copy_from_slice(&19u32.to_le_bytes());
        image[directory + 10..directory + 14]
            .copy_from_slice(&(system_cnf.len() as u32).to_le_bytes());
        image[directory + 32] = name.len() as u8;
        image[directory + 33..directory + 33 + name.len()].copy_from_slice(name);

        let file = 19 * SECTOR as usize;
        image[file..file + system_cnf.len()].copy_from_slice(system_cnf.as_bytes());
        image
    }

    fn system_of(bytes: &[u8]) -> Option<&'static str> {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("game.iso");
        std::fs::write(&path, bytes).unwrap();
        disc_system(&path)
    }

    #[test]
    fn reads_the_system_from_disc_headers() {
        let mut gamecube = vec![0u8; 0x100];
        gamecube[0x1c..0x20].copy_from_slice(&GAMECUBE_MAGIC.to_be_bytes());
        assert_eq!(system_of(&gamecube), Some("gc"));

        let mut wii = vec![0u8; 0x100];
        wii[0x18..0x1c].copy_from_slice(&WII_MAGIC.to_be_bytes());
        assert_eq!(system_of(&wii), Some("wii"));

        let mut rvz = vec![0u8; 0x100];
        rvz[..4].copy_from_slice(b"RVZ\x01");
        rvz[0x48..0x4c].copy_from_slice(&2u32.to_be_bytes());
        assert_eq!(system_of(&rvz), Some("wii"));

        let ps2 = playstation_iso("BOOT2 = cdrom0:\\SLUS_200.62;1\r\n", "PLAYSTATION");
        assert_eq!(system_of(&ps2), Some("ps2"));
        let ps1 = playstation_iso("BOOT = cdrom:\\SCUS_944.55;1\r\n", "PLAYSTATION");
        assert_eq!(system_of(&ps1), Some("psx"));
        let psp = playstation_iso("", "PSP GAME");
        assert_eq!(system_of(&psp), Some("psp"));

        assert_eq!(system_of(&[0u8; 0x9000]), None);
        assert_eq!(system_of(b"short"), None);
    }

    #[test]
    fn lists_the_files_each_descriptor_names() {
        let cue =
            "FILE \"Game (Track 1).bin\" BINARY\n  TRACK 01 MODE2/2352\nfile track2.bin BINARY\n";
        assert_eq!(
            descriptor_members(".cue", cue, "Game.cue"),
            ["Game (Track 1).bin", "track2.bin"]
        );
        let m3u = "#EXTM3U\nGame (Disc 1).chd\r\n\n.hidden\\Game (Disc 2).chd\n";
        assert_eq!(
            descriptor_members(".m3u", m3u, "Game.m3u"),
            ["Game (Disc 1).chd", ".hidden/Game (Disc 2).chd"]
        );
        let gdi = "2\n1 0 4 2352 track01.bin 0\n2 600 0 2352 \"track 02.raw\" 0\n";
        assert_eq!(
            descriptor_members(".gdi", gdi, "Game.gdi"),
            ["track01.bin", "track 02.raw"]
        );
        assert_eq!(
            descriptor_members(".ccd", "", "Game.ccd"),
            ["Game.img", "Game.sub"]
        );
    }
}
