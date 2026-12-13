//! The hashes an import worked out, kept in the master library at `<library>/.cache/scan-cache.json`
//! so another machine opening the same drive does not hash its files again. The folder is hidden,
//! and import and organize skip dot folders, so it never counts as library content. Entries are keyed by
//! the path relative to the library and trusted only while the file's size and mtime match.

use std::collections::{BTreeMap, HashSet};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::{Deserialize, Serialize};

const VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CachedHashes {
    pub size: u64,
    pub mtime_ms: i64,
    pub md5: String,
    pub crc32: String,
    pub ramd5: Option<String>,
    /// The ROM inside a zip or 7z, so a rescan opens the archive only when this is missing.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rom_filename: Option<String>,
}

#[derive(Default, Serialize, Deserialize)]
struct CacheFile {
    version: u32,
    entries: BTreeMap<String, CachedHashes>,
}

pub struct ScanCache {
    root: PathBuf,
    entries: BTreeMap<String, CachedHashes>,
    /// The files this scan listed, so a scan of the whole library can drop the entries of files
    /// that are gone.
    seen: HashSet<String>,
    dirty: bool,
}

/// Read from the open file, so it also works for a drive only `storage` can open. A scan takes the
/// time from the folder listing instead and calls this only when the listing has none.
pub fn mtime_ms(path: &Path) -> i64 {
    crate::storage::open(path)
        .and_then(|file| file.metadata())
        .and_then(|metadata| metadata.modified())
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}

/// exFAT keeps modified times to 10 ms in local time with a UTC offset, and macOS and Android
/// don't always read that offset the same way. So a time a whole number of quarter hours away
/// (within a day) counts as the same, and so does one within 2 seconds of it.
fn same_mtime(cached: i64, current: i64) -> bool {
    const SLACK_MS: i64 = 2_000;
    const QUARTER_HOUR_MS: i64 = 15 * 60 * 1_000;
    let delta = (cached - current).abs();
    if delta > 24 * 60 * 60 * 1_000 + SLACK_MS {
        return false;
    }
    let off_quarter = delta % QUARTER_HOUR_MS;
    off_quarter <= SLACK_MS || QUARTER_HOUR_MS - off_quarter <= SLACK_MS
}

impl ScanCache {
    pub fn file_path(root: &Path) -> PathBuf {
        root.join(".cache").join("scan-cache.json")
    }

    /// Where the cache lived before it moved to the hidden folder.
    fn legacy_file_path(root: &Path) -> PathBuf {
        root.join("pocketsync").join("scan-cache.json")
    }

    /// A missing, unreadable or older cache starts empty. A cache only at the old location is
    /// read from there and moves on the next save.
    pub fn load(root: &Path) -> Self {
        let legacy = !crate::storage::exists(&Self::file_path(root))
            && crate::storage::exists(&Self::legacy_file_path(root));
        let source = if legacy {
            Self::legacy_file_path(root)
        } else {
            Self::file_path(root)
        };
        let entries = crate::storage::read(&source)
            .ok()
            .and_then(|data| serde_json::from_slice::<CacheFile>(&data).ok())
            .filter(|file| file.version == VERSION)
            .map(|file| file.entries)
            .unwrap_or_default();
        Self {
            root: root.to_path_buf(),
            entries,
            seen: HashSet::new(),
            dirty: legacy,
        }
    }

    fn key(&self, path: &Path) -> Option<String> {
        let relative = path.strip_prefix(&self.root).ok()?;
        let parts: Vec<_> = relative
            .components()
            .map(|part| part.as_os_str().to_string_lossy())
            .collect();
        Some(parts.join("/"))
    }

    pub fn lookup(&self, path: &Path, size: u64, mtime_ms: i64) -> Option<&CachedHashes> {
        self.entries
            .get(&self.key(path)?)
            .filter(|entry| entry.size == size && same_mtime(entry.mtime_ms, mtime_ms))
    }

    /// Files outside the library are not cached.
    pub fn record(&mut self, path: &Path, hashes: CachedHashes) {
        let Some(key) = self.key(path) else {
            return;
        };
        if self.entries.get(&key) != Some(&hashes) {
            self.entries.insert(key, hashes);
            self.dirty = true;
        }
    }

    pub fn saw(&mut self, path: &Path) {
        if let Some(key) = self.key(path) {
            self.seen.insert(key);
        }
    }

    /// Drops the entries of files the scan did not list. Only a scan of the whole library may call
    /// this, since a scan of one folder lists nothing outside it.
    pub fn forget_unseen(&mut self) {
        let before = self.entries.len();
        self.entries.retain(|key, _| self.seen.contains(key));
        self.dirty |= self.entries.len() != before;
    }

    /// Writes the cache when an import added to it, through a `.part` file so a reader never sees
    /// half of it.
    pub fn save(&mut self) -> std::io::Result<()> {
        if !self.dirty {
            return Ok(());
        }
        let path = Self::file_path(&self.root);
        let file = CacheFile {
            version: VERSION,
            entries: std::mem::take(&mut self.entries),
        };
        let json = serde_json::to_vec(&file).expect("the cache serializes");
        self.entries = file.entries;
        crate::storage::write_atomically(&path, &json)?;
        self.dirty = false;
        let legacy = Self::legacy_file_path(&self.root);
        if crate::storage::exists(&legacy) {
            if let Err(err) = crate::storage::remove_file(&legacy) {
                log::warn!(
                    "Could not remove the old scan cache {}: {err}",
                    legacy.display()
                );
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn moves_a_cache_from_the_old_folder_into_the_hidden_one() {
        let dir = tempfile::tempdir().unwrap();
        let game = dir.path().join("roms/gb/Tetris.gb");
        let mut old = ScanCache::load(dir.path());
        old.record(&game, hashes(10, 5));
        old.save().unwrap();
        let legacy = ScanCache::legacy_file_path(dir.path());
        fs::create_dir_all(legacy.parent().unwrap()).unwrap();
        fs::rename(ScanCache::file_path(dir.path()), &legacy).unwrap();

        let mut cache = ScanCache::load(dir.path());
        assert_eq!(cache.lookup(&game, 10, 5), Some(&hashes(10, 5)));
        cache.save().unwrap();
        assert!(ScanCache::file_path(dir.path()).ends_with(".cache/scan-cache.json"));
        assert!(ScanCache::file_path(dir.path()).exists());
        assert!(!legacy.exists());
    }

    #[test]
    fn treats_exfat_rounding_and_time_zone_shifts_as_the_same_mtime() {
        let mac = 1_765_000_000_000;
        assert!(same_mtime(mac, mac));
        assert!(same_mtime(mac, mac + 10));
        assert!(same_mtime(mac, mac - 1_990));
        assert!(same_mtime(mac, mac + 5 * 60 * 60 * 1_000 + 30 * 60 * 1_000));
        assert!(same_mtime(mac, mac - 8 * 60 * 60 * 1_000 + 1_000));
        assert!(!same_mtime(mac, mac + 60_000));
        assert!(!same_mtime(mac, mac + 7 * 60 * 1_000));
        assert!(!same_mtime(mac, mac + 3 * 24 * 60 * 60 * 1_000));
    }

    fn hashes(size: u64, mtime_ms: i64) -> CachedHashes {
        CachedHashes {
            size,
            mtime_ms,
            md5: "md5".into(),
            crc32: "crc".into(),
            ramd5: Some("ra".into()),
            rom_filename: None,
        }
    }

    #[test]
    fn survives_a_reload_and_trusts_an_entry_only_while_size_and_mtime_match() {
        let dir = tempfile::tempdir().unwrap();
        let game = dir.path().join("roms/ps2/Okami.iso");
        let mut cache = ScanCache::load(dir.path());
        cache.record(&game, hashes(10, 5));
        cache.save().unwrap();

        let cache = ScanCache::load(dir.path());
        assert_eq!(cache.lookup(&game, 10, 5), Some(&hashes(10, 5)));
        assert_eq!(cache.lookup(&game, 11, 5), None);
        assert_eq!(cache.lookup(&game, 10, 60_005), None);
        let saved = fs::read_to_string(ScanCache::file_path(dir.path())).unwrap();
        assert!(saved.contains("\"roms/ps2/Okami.iso\""), "{saved}");
    }

    #[test]
    fn ignores_files_outside_the_library_and_writes_nothing_without_changes() {
        let dir = tempfile::tempdir().unwrap();
        let mut cache = ScanCache::load(&dir.path().join("library"));
        cache.record(&dir.path().join("elsewhere/Tetris.gb"), hashes(1, 1));
        cache.save().unwrap();
        assert!(!dir.path().join("library/pocketsync").exists());
    }

    #[test]
    fn a_corrupt_cache_starts_empty_and_a_missing_drive_fails_only_the_save() {
        let dir = tempfile::tempdir().unwrap();
        let path = ScanCache::file_path(dir.path());
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, b"{ not json").unwrap();
        let mut cache = ScanCache::load(dir.path());
        let game = dir.path().join("roms/gb/Tetris.gb");
        assert_eq!(cache.lookup(&game, 1, 1), None);

        let not_a_folder = dir.path().join("file");
        fs::write(&not_a_folder, b"").unwrap();
        let mut unplugged = ScanCache::load(&not_a_folder.join("Emulation"));
        unplugged.record(
            &not_a_folder.join("Emulation/roms/gb/Tetris.gb"),
            hashes(1, 1),
        );
        assert!(unplugged.save().is_err());
        cache.record(&game, hashes(1, 1));
        cache.save().unwrap();
    }
}
