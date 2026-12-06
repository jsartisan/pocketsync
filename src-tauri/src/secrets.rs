//! API keys in the OS credential store: macOS Keychain, Windows Credential Manager, or the Linux
//! Secret Service. The Electron build kept them as `safeStorage` blobs in the settings table,
//! which only Electron can decrypt, so users enter their keys once more in the Tauri build.

#[cfg(test)]
use std::collections::HashMap;
#[cfg(test)]
use std::sync::Mutex;

pub trait SecretStore: Send + Sync {
    fn get(&self, key: &str) -> Result<Option<String>, String>;
    fn set(&self, key: &str, value: &str) -> Result<(), String>;
    fn delete(&self, key: &str) -> Result<(), String>;
}

const SERVICE: &str = "app.pocketsync";

pub struct Keyring;

impl Keyring {
    fn entry(key: &str) -> Result<keyring::Entry, String> {
        keyring::Entry::new(SERVICE, key).map_err(unavailable)
    }
}

fn unavailable(err: keyring::Error) -> String {
    log::error!("Secure storage failed: {err}");
    "Secure storage is not available. Please ensure your system supports encryption.".into()
}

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

    /// Needs a running Secret Service (or Keychain / Credential Manager): `cargo test -- --ignored`.
    #[test]
    #[ignore]
    fn keyring_round_trips_a_secret() {
        let key = "test.pocketsync.roundtrip";
        Keyring.set(key, "s3cret").unwrap();
        assert_eq!(Keyring.get(key).unwrap().as_deref(), Some("s3cret"));
        Keyring.delete(key).unwrap();
        assert_eq!(Keyring.get(key).unwrap(), None);
    }
}
