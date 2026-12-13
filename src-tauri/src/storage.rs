//! Folder picking and file access for the library. Desktop uses the native dialog and `std::fs`.
//!
//! Android's picker answers with a document-tree URI. A folder on the phone or an SD card also
//! has a path under `/storage`, which all-files access lets the app read directly. A USB drive
//! does not: Android mounts it without making it visible to apps, so `/storage/<volume id>` never
//! exists. Paths on such a volume are still stored as `/storage/<volume id>/...`, and the calls
//! here reach them through the tree the user granted in the picker.

use std::fs::File;
use std::io::{self, Read};
use std::path::{Path, PathBuf};

use tauri::AppHandle;

#[cfg(desktop)]
pub fn pick_folder(app: &AppHandle, title: &str) -> Result<Option<PathBuf>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(picked) = app.dialog().file().set_title(title).blocking_pick_folder() else {
        return Ok(None);
    };
    picked.into_path().map(Some).map_err(|err| err.to_string())
}

#[cfg(target_os = "android")]
pub fn pick_folder(app: &AppHandle, _title: &str) -> Result<Option<PathBuf>, String> {
    android::pick_folder(app)
}

pub struct Meta {
    pub is_dir: bool,
    pub is_file: bool,
    pub len: u64,
}

pub struct DirEntry {
    pub name: String,
    pub modified_ms: Option<i64>,
    pub meta: Meta,
}

/// The entries in a folder, in no particular order.
pub fn read_dir_entries(path: &Path) -> io::Result<Vec<DirEntry>> {
    #[cfg(target_os = "android")]
    if let Some(document) = document_id(path) {
        return android::list_dir(&document);
    }
    std::fs::read_dir(path)?
        .map(|entry| {
            let entry = entry?;
            let name = entry.file_name().to_string_lossy().into_owned();
            // Follows symlinks, so a linked game folder scans like a real one. A broken link
            // lists as neither a file nor a folder.
            let Ok(metadata) = std::fs::metadata(entry.path()) else {
                return Ok(DirEntry {
                    name,
                    modified_ms: None,
                    meta: Meta {
                        is_dir: false,
                        is_file: false,
                        len: 0,
                    },
                });
            };
            let modified_ms = metadata
                .modified()
                .ok()
                .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|elapsed| elapsed.as_millis() as i64);
            Ok(DirEntry {
                name,
                modified_ms,
                meta: Meta {
                    is_dir: metadata.is_dir(),
                    is_file: metadata.is_file(),
                    len: metadata.len(),
                },
            })
        })
        .collect()
}

/// The names in a folder, in no particular order.
pub fn read_dir_names(path: &Path) -> io::Result<Vec<String>> {
    Ok(read_dir_entries(path)?
        .into_iter()
        .map(|entry| entry.name)
        .collect())
}

pub fn metadata(path: &Path) -> io::Result<Meta> {
    #[cfg(target_os = "android")]
    if let Some(document) = document_id(path) {
        return android::stat(&document);
    }
    let metadata = std::fs::metadata(path)?;
    Ok(Meta {
        is_dir: metadata.is_dir(),
        is_file: metadata.is_file(),
        len: metadata.len(),
    })
}

pub fn open(path: &Path) -> io::Result<File> {
    #[cfg(target_os = "android")]
    if let Some(document) = document_id(path) {
        return android::open(&document, "r");
    }
    File::open(path)
}

pub fn read(path: &Path) -> io::Result<Vec<u8>> {
    let mut data = Vec::new();
    open(path)?.read_to_end(&mut data)?;
    Ok(data)
}

pub fn exists(path: &Path) -> bool {
    metadata(path).is_ok()
}

/// Writes through a `.part` file so a cancelled run never leaves half a file behind, creating
/// the folders above it as needed.
pub fn write_atomically(file: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut partial = file.as_os_str().to_owned();
    partial.push(".part");
    let partial = PathBuf::from(partial);
    #[cfg(target_os = "android")]
    if let (Some(document), Some(part)) = (document_id(file), document_id(&partial)) {
        return android::write_atomically(&document, &part, bytes);
    }
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir)?;
    }
    std::fs::write(&partial, bytes)?;
    std::fs::rename(&partial, file)
}

pub fn remove_file(path: &Path) -> io::Result<()> {
    #[cfg(target_os = "android")]
    if let Some(document) = document_id(path) {
        return android::delete(&document);
    }
    std::fs::remove_file(path)
}

/// Moves a file to the Trash or Recycle Bin, so a deleted game can be put back. Android has no
/// Trash, so the file is deleted there.
#[cfg(not(target_os = "android"))]
pub fn discard_file(path: &Path) -> io::Result<()> {
    #[allow(unused_mut)]
    let mut trash = trash::TrashContext::default();
    // Finder's method asks for permission to control Finder the first time.
    #[cfg(target_os = "macos")]
    trash::macos::TrashContextExtMacos::set_delete_method(
        &mut trash,
        trash::macos::DeleteMethod::NsFileManager,
    );
    trash.delete(path).map_err(io::Error::other)
}

#[cfg(target_os = "android")]
pub fn discard_file(path: &Path) -> io::Result<()> {
    remove_file(path)
}

/// Whether the path is on a drive the app reaches only through the folder picker's grant, such as
/// a USB drive on Android. Moving files around on one isn't supported yet.
#[cfg(target_os = "android")]
pub fn reached_through_picker(path: &Path) -> bool {
    document_id(path).is_some()
}

#[cfg(not(target_os = "android"))]
pub fn reached_through_picker(_path: &Path) -> bool {
    false
}

/// The external-storage document behind a path on a volume apps can't see, such as
/// `6864-D0A8:Emulation/roms` for `/storage/6864-D0A8/Emulation/roms`.
#[cfg(target_os = "android")]
fn document_id(path: &Path) -> Option<String> {
    let (volume, relative) = volume_document(path)?;
    if Path::new("/storage").join(&volume).exists() {
        return None;
    }
    Some(format!("{volume}:{relative}"))
}

/// Whether the path is on a USB drive or SD card plugged into an Android phone.
pub fn on_removable_volume(path: &Path) -> bool {
    volume_document(path).is_some()
}

/// Splits `/storage/<volume>/<relative>` for any volume but the phone's own storage.
fn volume_document(path: &Path) -> Option<(String, String)> {
    let rest = path.to_str()?.strip_prefix("/storage/")?;
    let (volume, relative) = rest.split_once('/').unwrap_or((rest, ""));
    if volume.is_empty() || matches!(volume, "emulated" | "self") {
        return None;
    }
    Some((volume.to_string(), relative.trim_matches('/').to_string()))
}

const EXTERNAL_STORAGE_TREE: &str = "content://com.android.externalstorage.documents/tree/";

/// `content://com.android.externalstorage.documents/tree/primary%3AEmulation` names
/// `/storage/emulated/0/Emulation`; a USB drive or SD card shows up by volume id, as in
/// `tree/1A2B-3C4D%3Aroms` for `/storage/1A2B-3C4D/roms`.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn tree_uri_to_path(uri: &str) -> Option<PathBuf> {
    let tree = uri.strip_prefix(EXTERNAL_STORAGE_TREE)?;
    let tree = tree.split('/').next()?;
    let document = percent_encoding::percent_decode_str(tree)
        .decode_utf8()
        .ok()?;
    let (volume, relative) = document.split_once(':')?;
    let root = match volume {
        "" => return None,
        "primary" => PathBuf::from("/storage/emulated/0"),
        id => PathBuf::from("/storage").join(id),
    };
    let relative = relative.trim_matches('/');
    Some(if relative.is_empty() {
        root
    } else {
        root.join(relative)
    })
}

#[cfg(target_os = "android")]
pub mod android {
    use std::fs::File;
    use std::io;
    use std::os::fd::FromRawFd;
    use std::path::PathBuf;
    use std::sync::OnceLock;

    use serde::{de::DeserializeOwned, Deserialize, Serialize};
    use tauri::plugin::{Builder, PluginHandle, TauriPlugin};
    use tauri::{AppHandle, Wry};

    use super::Meta;

    static PLUGIN: OnceLock<PluginHandle<Wry>> = OnceLock::new();

    #[derive(Deserialize)]
    struct Access {
        granted: bool,
    }

    #[derive(Deserialize)]
    struct PickedFolder {
        uri: Option<String>,
    }

    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Document<'a> {
        doc_id: &'a str,
        mode: Option<&'a str>,
        name: Option<&'a str>,
    }

    #[derive(Deserialize)]
    struct Listing {
        entries: Vec<Entry>,
    }

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Entry {
        name: String,
        modified: Option<i64>,
        is_dir: bool,
        size: u64,
    }

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Stat {
        exists: bool,
        is_dir: bool,
        size: u64,
    }

    #[derive(Deserialize)]
    struct Opened {
        fd: i32,
    }

    #[derive(Deserialize)]
    struct Done {}

    /// Registers `StoragePlugin.kt` from the Android project.
    pub fn init() -> TauriPlugin<Wry> {
        Builder::<Wry>::new("pocketsync-storage")
            .setup(|_app, api| {
                let handle = api.register_android_plugin("app.pocketsync", "StoragePlugin")?;
                let _ = PLUGIN.set(handle);
                Ok(())
            })
            .build()
    }

    fn call<T: DeserializeOwned>(command: &str, args: impl Serialize) -> Result<T, String> {
        PLUGIN
            .get()
            .ok_or_else(|| "The Android storage plugin is not loaded".to_string())?
            .run_mobile_plugin::<T>(command, args)
            .map_err(|err| err.to_string())
    }

    fn document_call<T: DeserializeOwned>(
        command: &str,
        doc_id: &str,
        mode: Option<&str>,
    ) -> io::Result<T> {
        let args = Document {
            doc_id,
            mode,
            name: None,
        };
        call(command, args).map_err(io::Error::other)
    }

    pub fn list_dir(doc_id: &str) -> io::Result<Vec<super::DirEntry>> {
        let listing: Listing = document_call("listDir", doc_id, None)?;
        Ok(listing
            .entries
            .into_iter()
            .map(|entry| super::DirEntry {
                name: entry.name,
                modified_ms: entry.modified,
                meta: Meta {
                    is_dir: entry.is_dir,
                    is_file: !entry.is_dir,
                    len: entry.size,
                },
            })
            .collect())
    }

    /// Creates the `.part` document (and any missing folders above it), fills it, then renames
    /// it over the final name.
    pub fn write_atomically(doc_id: &str, part_id: &str, bytes: &[u8]) -> io::Result<()> {
        use std::io::Write;
        document_call::<Done>("createFile", part_id, None)?;
        open(part_id, "wt")?.write_all(bytes)?;
        let name = doc_id.rsplit(['/', ':']).next().unwrap_or(doc_id);
        let args = Document {
            doc_id: part_id,
            mode: None,
            name: Some(name),
        };
        call::<Done>("rename", args)
            .map(|_| ())
            .map_err(io::Error::other)
    }

    pub fn stat(doc_id: &str) -> io::Result<Meta> {
        let stat: Stat = document_call("stat", doc_id, None)?;
        if !stat.exists {
            return Err(io::Error::new(
                io::ErrorKind::NotFound,
                "Not found. Check the drive is plugged into the phone.",
            ));
        }
        Ok(Meta {
            is_dir: stat.is_dir,
            is_file: !stat.is_dir,
            len: stat.size,
        })
    }

    pub fn open(doc_id: &str, mode: &str) -> io::Result<File> {
        let opened: Opened = document_call("openFile", doc_id, Some(mode))?;
        // SAFETY: the plugin detached this descriptor from its ParcelFileDescriptor, so the
        // File becomes its only owner.
        Ok(unsafe { File::from_raw_fd(opened.fd) })
    }

    pub fn delete(doc_id: &str) -> io::Result<()> {
        document_call::<Done>("deleteFile", doc_id, None).map(|_| ())
    }

    /// Opens Android's "All files access" screen when the app does not have it yet, and waits
    /// for the user to come back from it.
    fn request_all_files_access() -> Result<bool, String> {
        call::<Access>("requestAllFilesAccess", ()).map(|access| access.granted)
    }

    pub fn pick_folder(_app: &AppHandle) -> Result<Option<PathBuf>, String> {
        if !request_all_files_access()? {
            return Err("Pocketsync needs All files access to read your library. Turn it on for Pocketsync, then pick the folder again.".into());
        }
        let picked: PickedFolder = call("pickFolder", ())?;
        let Some(uri) = picked.uri else {
            return Ok(None);
        };
        let path = super::tree_uri_to_path(&uri).ok_or_else(|| {
            format!("Pick a folder on the phone's storage, an SD card or a USB drive ({uri}).")
        })?;
        super::metadata(&path).map_err(|err| {
            format!(
                "Pocketsync can't open {}: {err} Check the drive is still plugged into the phone, then pick the folder again.",
                path.display()
            )
        })?;
        Ok(Some(path))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_internal_storage_trees_to_their_path() {
        assert_eq!(
            tree_uri_to_path(
                "content://com.android.externalstorage.documents/tree/primary%3AEmulation%2Froms"
            ),
            Some(PathBuf::from("/storage/emulated/0/Emulation/roms"))
        );
        assert_eq!(
            tree_uri_to_path("content://com.android.externalstorage.documents/tree/primary%3A"),
            Some(PathBuf::from("/storage/emulated/0"))
        );
    }

    #[test]
    fn maps_usb_drives_and_sd_cards_by_volume_id() {
        assert_eq!(
            tree_uri_to_path(
                "content://com.android.externalstorage.documents/tree/1A2B-3C4D%3AEmulation/document/1A2B-3C4D%3AEmulation"
            ),
            Some(PathBuf::from("/storage/1A2B-3C4D/Emulation"))
        );
    }

    #[test]
    fn refuses_trees_from_other_providers() {
        assert_eq!(
            tree_uri_to_path("content://com.android.providers.downloads.documents/tree/downloads"),
            None
        );
    }

    #[test]
    fn splits_paths_on_external_volumes_into_volume_and_relative_path() {
        assert_eq!(
            volume_document(Path::new("/storage/6864-D0A8/Emulation/roms/gb/Tetris.gb")),
            Some(("6864-D0A8".into(), "Emulation/roms/gb/Tetris.gb".into()))
        );
        assert_eq!(
            volume_document(Path::new("/storage/6864-D0A8")),
            Some(("6864-D0A8".into(), String::new()))
        );
        assert_eq!(
            volume_document(Path::new("/storage/emulated/0/Emulation")),
            None
        );
        assert_eq!(volume_document(Path::new("/Volumes/SSD/Emulation")), None);
    }

    #[test]
    fn reads_plain_paths_through_std_fs() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir(dir.path().join("gb")).unwrap();
        std::fs::write(dir.path().join("Tetris.gb"), b"rom").unwrap();
        let mut names = read_dir_names(dir.path()).unwrap();
        names.sort();
        assert_eq!(names, ["Tetris.gb", "gb"]);
        assert!(metadata(&dir.path().join("gb")).unwrap().is_dir);
        assert_eq!(metadata(&dir.path().join("Tetris.gb")).unwrap().len, 3);
        assert_eq!(read(&dir.path().join("Tetris.gb")).unwrap(), b"rom");
        remove_file(&dir.path().join("Tetris.gb")).unwrap();
        assert!(!exists(&dir.path().join("Tetris.gb")));
    }
}
