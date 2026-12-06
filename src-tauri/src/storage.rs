//! Folder picking. Desktop uses the native dialog. Android's picker answers with a document-tree
//! URI instead of a path, so the app asks for all-files access and reads the same folder through
//! its path under `/storage`, which keeps import, sync and media on plain `std::fs`.

use std::path::PathBuf;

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
    use std::path::PathBuf;

    use serde::Deserialize;
    use tauri::plugin::{Builder, PluginHandle, TauriPlugin};
    use tauri::{AppHandle, Manager, Runtime, Wry};

    struct Storage<R: Runtime>(PluginHandle<R>);

    #[derive(Deserialize)]
    struct Access {
        granted: bool,
    }

    #[derive(Deserialize)]
    struct PickedFolder {
        uri: Option<String>,
    }

    /// Registers `StoragePlugin.kt` from the Android project.
    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::<R>::new("pocketsync-storage")
            .setup(|app, api| {
                let handle = api.register_android_plugin("app.pocketsync", "StoragePlugin")?;
                app.manage(Storage(handle));
                Ok(())
            })
            .build()
    }

    fn handle(app: &AppHandle) -> Result<&PluginHandle<Wry>, String> {
        app.try_state::<Storage<Wry>>()
            .map(|state| &state.inner().0)
            .ok_or_else(|| "The Android storage plugin is not loaded".to_string())
    }

    /// Opens Android's "All files access" screen when the app does not have it yet, and waits
    /// for the user to come back from it.
    pub fn request_all_files_access(app: &AppHandle) -> Result<bool, String> {
        handle(app)?
            .run_mobile_plugin::<Access>("requestAllFilesAccess", ())
            .map(|access| access.granted)
            .map_err(|err| err.to_string())
    }

    pub fn pick_folder(app: &AppHandle) -> Result<Option<PathBuf>, String> {
        if !request_all_files_access(app)? {
            return Err("Pocketsync needs All files access to read your library. Turn it on for Pocketsync, then pick the folder again.".into());
        }
        let picked = handle(app)?
            .run_mobile_plugin::<PickedFolder>("pickFolder", ())
            .map_err(|err| err.to_string())?;
        let Some(uri) = picked.uri else {
            return Ok(None);
        };
        super::tree_uri_to_path(&uri).map(Some).ok_or_else(|| {
            format!("Pick a folder on the phone's storage, an SD card or a USB drive ({uri}).")
        })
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
}
