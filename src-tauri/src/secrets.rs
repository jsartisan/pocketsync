//! API keys in the OS credential store: macOS Keychain, Windows Credential Manager, or the Linux
//! Secret Service. Android has no backend in the keyring crate, so there they live in a file in
//! the app's private data folder, which other apps cannot read. The Electron build kept them as
//! `safeStorage` blobs in the settings table, which only Electron can decrypt, so users enter
//! their keys once more in the Tauri build.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;

pub trait SecretStore: Send + Sync {
    fn get(&self, key: &str) -> Result<Option<String>, String>;
    fn set(&self, key: &str, value: &str) -> Result<(), String>;
    fn delete(&self, key: &str) -> Result<(), String>;
}

#[cfg(not(target_os = "android"))]
const SERVICE: &str = "app.pocketsync";

#[cfg(not(target_os = "android"))]
pub struct Keyring;

#[cfg(not(target_os = "android"))]

impl Keyring {
    fn entry(key: &str) -> Result<keyring::Entry, String> {
        keyring::Entry::new(SERVICE, key).map_err(unavailable)
    }
}

#[cfg(not(target_os = "android"))]
fn unavailable(err: keyring::Error) -> String {
    log::error!("Secure storage failed: {err}");
    "Secure storage is not available. Please ensure your system supports encryption.".into()
}

#[cfg(not(target_os = "android"))]
impl SecretStore for Keyring {
    fn get(&self, key: &str) -> Result<Option<String>, String> {
        match Self::entry(key)?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(err) => Err(unavailable(err)),
        }
    }

    fn set(&self, key: &str, value: &str) -> Result<(), String> {
        Self::entry(key)?.set_password(value).map_err(unavailable)
    }

    fn delete(&self, key: &str) -> Result<(), String> {
        match Self::entry(key)?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(err) => Err(unavailable(err)),
        }
    }
}

/// Secrets as a JSON object in one file, rewritten whole on every change.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub struct FileStore {
    path: PathBuf,
    lock: Mutex<()>,
}

#[cfg_attr(not(target_os = "android"), allow(dead_code))]
impl FileStore {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            lock: Mutex::new(()),
        }
    }

    fn read(&self) -> Result<HashMap<String, String>, String> {
        match std::fs::read_to_string(&self.path) {
            Ok(text) => serde_json::from_str(&text).map_err(|err| err.to_string()),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(HashMap::new()),
            Err(err) => Err(err.to_string()),
        }
    }

    fn update(&self, change: impl FnOnce(&mut HashMap<String, String>)) -> Result<(), String> {
        let _guard = self.lock.lock().map_err(|err| err.to_string())?;
        let mut secrets = self.read()?;
        change(&mut secrets);
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir).map_err(|err| err.to_string())?;
        }
        let text = serde_json::to_string(&secrets).map_err(|err| err.to_string())?;
        std::fs::write(&self.path, text).map_err(|err| err.to_string())
    }
}

impl SecretStore for FileStore {
    fn get(&self, key: &str) -> Result<Option<String>, String> {
        let _guard = self.lock.lock().map_err(|err| err.to_string())?;
        Ok(self.read()?.remove(key))
    }

    fn set(&self, key: &str, value: &str) -> Result<(), String> {
        self.update(|secrets| {
            secrets.insert(key.into(), value.into());
        })
    }

    fn delete(&self, key: &str) -> Result<(), String> {
        self.update(|secrets| {
            secrets.remove(key);
        })
    }
}

#[cfg(test)]
#[derive(Default)]
pub struct MemoryStore(Mutex<HashMap<String, String>>);

#[cfg(test)]
impl SecretStore for MemoryStore {
    fn get(&self, key: &str) -> Result<Option<String>, String> {
        Ok(self.0.lock().unwrap().get(key).cloned())
    }

    fn set(&self, key: &str, value: &str) -> Result<(), String> {
        self.0.lock().unwrap().insert(key.into(), value.into());
        Ok(())
    }

    fn delete(&self, key: &str) -> Result<(), String> {
        self.0.lock().unwrap().remove(key);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn file_store_keeps_secrets_across_instances() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("nested/secrets.json");
        let store = FileStore::new(path.clone());
        assert_eq!(store.get("ra.key").unwrap(), None);
        store.set("ra.key", "s3cret").unwrap();
        store.set("sgdb.key", "other").unwrap();
        let reopened = FileStore::new(path);
        assert_eq!(reopened.get("ra.key").unwrap().as_deref(), Some("s3cret"));
        reopened.delete("ra.key").unwrap();
        assert_eq!(reopened.get("ra.key").unwrap(), None);
        assert_eq!(reopened.get("sgdb.key").unwrap().as_deref(), Some("other"));
    }

    /// Needs a running Secret Service (or Keychain / Credential Manager): `cargo test -- --ignored`.
    #[test]
    #[ignore]
    #[cfg(not(target_os = "android"))]
    fn keyring_round_trips_a_secret() {
        let key = "test.pocketsync.roundtrip";
        Keyring.set(key, "s3cret").unwrap();
        assert_eq!(Keyring.get(key).unwrap().as_deref(), Some("s3cret"));
        Keyring.delete(key).unwrap();
        assert_eq!(Keyring.get(key).unwrap(), None);
    }
}
