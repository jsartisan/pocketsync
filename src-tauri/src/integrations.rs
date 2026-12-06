//! RetroAchievements and SteamGridDB credentials. Usernames stay in the settings table; API keys
//! live only in the OS credential store.

use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::secrets::SecretStore;
use crate::settings;

const RA_USERNAME_KEY: &str = "integration.retroachievements.username";
const RA_API_KEY: &str = "integration.retroachievements.apiKey";
const STEAMGRIDDB_API_KEY: &str = "integration.steamgriddb.apiKey";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RetroAchievementsConfig {
    pub username: String,
    pub api_key: String,
}

fn db(err: rusqlite::Error) -> String {
    err.to_string()
}

/// A secret, or None when it is missing or the credential store can't be read here.
fn read_secret(secrets: &dyn SecretStore, key: &str) -> Option<String> {
    secrets.get(key).unwrap_or_else(|err| {
        log::warn!("Cannot read {key}: {err}");
        None
    })
}

pub fn get_retro_achievements(
    conn: &Connection,
    secrets: &dyn SecretStore,
) -> Result<Option<RetroAchievementsConfig>, String> {
    let Some(username) = settings::get_value(conn, RA_USERNAME_KEY).map_err(db)? else {
        return Ok(None);
    };
    Ok(read_secret(secrets, RA_API_KEY)
        .map(|api_key| RetroAchievementsConfig { username, api_key }))
}

/// Validates and saves the credentials, with the same checks and messages as the Electron build.
pub fn set_retro_achievements(
    conn: &Connection,
    secrets: &dyn SecretStore,
    config: &RetroAchievementsConfig,
) -> Result<(), String> {
    let RetroAchievementsConfig { username, api_key } = config;
    if username.is_empty() || api_key.is_empty() {
        return Err("Both username and API key are required".into());
    }
    if api_key.trim().is_empty() || api_key.contains(' ') || api_key.chars().count() < 10 {
        return Err("API key format appears invalid".into());
    }
    secrets.set(RA_API_KEY, api_key)?;
    settings::set_value(conn, RA_USERNAME_KEY, username).map_err(db)?;
    log::info!("RetroAchievements config added for user: {username}");
    Ok(())
}

pub fn remove_retro_achievements(
    conn: &Connection,
    secrets: &dyn SecretStore,
) -> Result<(), String> {
    settings::remove_value(conn, RA_USERNAME_KEY).map_err(db)?;
    settings::remove_value(conn, RA_API_KEY).map_err(db)?;
    secrets.delete(RA_API_KEY)
}

pub fn get_steam_grid_db_key(secrets: &dyn SecretStore) -> Option<String> {
    read_secret(secrets, STEAMGRIDDB_API_KEY)
}

pub fn set_steam_grid_db_key(secrets: &dyn SecretStore, api_key: &str) -> Result<(), String> {
    let key = api_key.trim();
    if key.len() < 16 || !key.chars().all(|c| c.is_ascii_alphanumeric()) {
        return Err("That does not look like a SteamGridDB API key.".into());
    }
    secrets.set(STEAMGRIDDB_API_KEY, key)
}

pub fn remove_steam_grid_db_key(
    conn: &Connection,
    secrets: &dyn SecretStore,
) -> Result<(), String> {
    settings::remove_value(conn, STEAMGRIDDB_API_KEY).map_err(db)?;
    secrets.delete(STEAMGRIDDB_API_KEY)
}

/// A key baked into release builds from the `STEAMGRIDDB_API_KEY` Actions secret.
pub const BUILT_IN_STEAMGRIDDB_KEY: Option<&str> = option_env!("STEAMGRIDDB_API_KEY");

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum SteamGridDbKeySource {
    User,
    BuiltIn,
    None,
}

/// The key downloads use: the user's own from Preferences overrides the built-in one.
pub fn steam_grid_db_key(
    secrets: &dyn SecretStore,
    built_in: Option<&str>,
) -> (SteamGridDbKeySource, Option<String>) {
    if let Some(key) = get_steam_grid_db_key(secrets) {
        return (SteamGridDbKeySource::User, Some(key));
    }
    match built_in.filter(|key| !key.is_empty()) {
        Some(key) => (SteamGridDbKeySource::BuiltIn, Some(key.to_string())),
        None => (SteamGridDbKeySource::None, None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::secrets::MemoryStore;

    fn conn() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
        (dir, conn)
    }

    fn config(api_key: &str) -> RetroAchievementsConfig {
        RetroAchievementsConfig {
            username: "player".into(),
            api_key: api_key.into(),
        }
    }

    #[test]
    fn saves_ra_credentials_with_the_key_outside_the_database() {
        let (_dir, conn) = conn();
        let secrets = MemoryStore::default();
        set_retro_achievements(&conn, &secrets, &config("abcdefghij123")).unwrap();

        assert_eq!(
            get_retro_achievements(&conn, &secrets).unwrap(),
            Some(config("abcdefghij123"))
        );
        assert_eq!(settings::get_value(&conn, RA_API_KEY).unwrap(), None);

        remove_retro_achievements(&conn, &secrets).unwrap();
        assert_eq!(get_retro_achievements(&conn, &secrets).unwrap(), None);
        assert_eq!(secrets.get(RA_API_KEY).unwrap(), None);
    }

    #[test]
    fn rejects_malformed_ra_keys_with_the_electron_messages() {
        let (_dir, conn) = conn();
        let secrets = MemoryStore::default();
        assert_eq!(
            set_retro_achievements(&conn, &secrets, &config("")),
            Err("Both username and API key are required".into())
        );
        assert_eq!(
            set_retro_achievements(&conn, &secrets, &config("has a space key")),
            Err("API key format appears invalid".into())
        );
        assert_eq!(get_retro_achievements(&conn, &secrets).unwrap(), None);
    }

    #[test]
    fn an_electron_encrypted_key_reads_as_disconnected() {
        let (_dir, conn) = conn();
        settings::set_value(&conn, RA_USERNAME_KEY, "player").unwrap();
        settings::set_value(&conn, RA_API_KEY, "djEwXXXXsafeStorageBlob").unwrap();
        assert_eq!(
            get_retro_achievements(&conn, &MemoryStore::default()).unwrap(),
            None
        );
    }

    #[test]
    fn a_user_steamgriddb_key_overrides_the_built_in_one() {
        let (_dir, conn) = conn();
        let secrets = MemoryStore::default();
        assert_eq!(
            steam_grid_db_key(&secrets, None),
            (SteamGridDbKeySource::None, None)
        );
        assert_eq!(
            steam_grid_db_key(&secrets, Some("builtinbuiltin1234")).0,
            SteamGridDbKeySource::BuiltIn
        );

        assert!(set_steam_grid_db_key(&secrets, "not a key").is_err());
        set_steam_grid_db_key(&secrets, "  abcdef0123456789abcd ").unwrap();
        assert_eq!(
            steam_grid_db_key(&secrets, Some("builtinbuiltin1234")),
            (
                SteamGridDbKeySource::User,
                Some("abcdef0123456789abcd".into())
            )
        );

        remove_steam_grid_db_key(&conn, &secrets).unwrap();
        assert_eq!(
            steam_grid_db_key(&secrets, Some("builtinbuiltin1234")).0,
            SteamGridDbKeySource::BuiltIn
        );
    }
}
