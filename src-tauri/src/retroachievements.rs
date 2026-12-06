//! The RetroAchievements web API, shaped the way `@retroachievements/api` returns it.

use std::collections::HashMap;
use std::sync::OnceLock;

use serde::Deserialize;
use serde_json::{Map, Value};

use crate::http::Http;
use crate::integrations::RetroAchievementsConfig;
use crate::libretro::encode_uri_component;

const API_BASE: &str = "https://retroachievements.org/API";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GameDb {
    games: Vec<GameEntry>,
    hash_map: HashMap<String, usize>,
}

#[derive(Deserialize)]
struct GameEntry {
    id: u64,
}

/// The RetroAchievements game ID for a ROM hash, from the bundled game database.
pub fn lookup_game_id(hash: &str) -> Option<u64> {
    static DB: OnceLock<GameDb> = OnceLock::new();
    let db = DB.get_or_init(|| {
        serde_json::from_slice(include_bytes!("../../src/data/ra/all-games.json"))
            .expect("the bundled RetroAchievements game database parses")
    });
    db.hash_map
        .get(hash)
        .and_then(|index| db.games.get(*index))
        .map(|game| game.id)
}

fn request_url(endpoint: &str, auth: &RetroAchievementsConfig, args: &[(&str, String)]) -> String {
    let mut query = vec![("z", auth.username.clone()), ("y", auth.api_key.clone())];
    query.extend(args.iter().map(|(k, v)| (*k, v.clone())));
    let query: Vec<String> = query
        .iter()
        .map(|(k, v)| format!("{k}={}", encode_uri_component(v)))
        .collect();
    format!("{API_BASE}/{endpoint}?{}", query.join("&"))
}

async fn call(http: &impl Http, url: &str) -> Result<Value, String> {
    let response = http.get(url, None).await?;
    if !response.ok() {
        let reason = reqwest::StatusCode::from_u16(response.status)
            .ok()
            .and_then(|status| status.canonical_reason())
            .unwrap_or("");
        return Err(format!("HTTP Error: Status {} {reason}", response.status));
    }
    serde_json::from_slice(&response.body).map_err(|err| err.to_string())
}

/// `"ID"` to `"id"`, `"GameID"` to `"gameId"`, `"BadgeURL"` to `"badgeUrl"`, as the JS library does.
fn naive_camel_case(key: &str) -> String {
    if key.to_uppercase() == key {
        return key.to_lowercase();
    }
    let mut chars = key.chars();
    let first = chars
        .next()
        .map(|c| c.to_lowercase().to_string())
        .unwrap_or_default();
    (first + chars.as_str())
        .replace("ULID", "Ulid")
        .replace("ID", "Id")
        .replace("URL", "Url")
        .replace("rA", "ra")
        .replace("visibleUserawards", "visibleUserAwards")
}

fn to_number(value: &Value) -> Value {
    let number = match value {
        Value::Null => return Value::Null,
        Value::Number(_) => return value.clone(),
        Value::Bool(b) => Some(f64::from(u8::from(*b))),
        Value::String(s) if s.trim().is_empty() => Some(0.0),
        Value::String(s) => s.trim().parse::<f64>().ok(),
        _ => None,
    };
    number
        .and_then(|n| {
            if n.fract() == 0.0 && n.abs() < 9e15 {
                Some(Value::from(n as i64))
            } else {
                serde_json::Number::from_f64(n).map(Value::Number)
            }
        })
        .unwrap_or(Value::Null)
}

fn to_bool(value: &Value) -> Value {
    match value {
        Value::Null => Value::Null,
        Value::String(s) => Value::Bool(s == "1" || s == "true"),
        Value::Number(n) => Value::Bool(n.as_f64() == Some(1.0)),
        Value::Bool(b) => Value::Bool(*b),
        _ => Value::Bool(false),
    }
}

/// Port of the library's `serializeProperties`: camelCase keys, with listed keys cast.
fn serialize_properties(value: Value, numbers: &[&str], booleans: &[&str]) -> Value {
    match value {
        Value::Array(items) => Value::Array(
            items
                .into_iter()
                .map(|item| serialize_properties(item, numbers, booleans))
                .collect(),
        ),
        Value::Object(object) => {
            let mut out = Map::new();
            for (key, original) in object {
                let mut sanitized = original;
                if numbers.contains(&key.as_str()) {
                    sanitized = to_number(&sanitized);
                }
                if booleans.contains(&key.as_str()) {
                    sanitized = to_bool(&sanitized);
                }
                out.insert(
                    naive_camel_case(&key),
                    serialize_properties(sanitized, numbers, booleans),
                );
            }
            Value::Object(out)
        }
        other => other,
    }
}

pub async fn get_user_profile(
    http: &impl Http,
    auth: &RetroAchievementsConfig,
) -> Result<Value, String> {
    let url = request_url(
        "API_GetUserProfile.php",
        auth,
        &[("u", auth.username.clone())],
    );
    Ok(serialize_properties(
        call(http, &url).await?,
        &[
            "TotalPoints",
            "TotalSoftcorePoints",
            "TotalTruePoints",
            "Permissions",
        ],
        &["Untracked", "UserWallActive"],
    ))
}

/// The game's metadata and the user's progress, or None when the hash isn't a known game.
pub async fn get_game_info_and_user_progress(
    http: &impl Http,
    auth: &RetroAchievementsConfig,
    rom_hash: &str,
) -> Result<Option<Value>, String> {
    let Some(game_id) = lookup_game_id(rom_hash) else {
        return Ok(None);
    };
    let url = request_url(
        "API_GetGameInfoAndUserProgress.php",
        auth,
        &[("g", game_id.to_string()), ("u", auth.username.clone())],
    );
    Ok(Some(serialize_properties(
        call(http, &url).await?,
        &[
            "ID",
            "NumAwarded",
            "NumAwardedHardcore",
            "Points",
            "TrueRatio",
            "DisplayOrder",
            "NumDistinctPlayersCasual",
            "NumDistinctPlayersHardcore",
        ],
        &[],
    )))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::media::tests::FakeHttp;

    fn auth() -> RetroAchievementsConfig {
        RetroAchievementsConfig {
            username: "player one".into(),
            api_key: "key123".into(),
        }
    }

    #[test]
    fn camel_cases_keys_like_the_js_library() {
        assert_eq!(naive_camel_case("ID"), "id");
        assert_eq!(naive_camel_case("GameID"), "gameId");
        assert_eq!(naive_camel_case("UserPic"), "userPic");
        assert_eq!(naive_camel_case("BadgeURL"), "badgeUrl");
        assert_eq!(naive_camel_case("RAPoints"), "raPoints");
    }

    #[test]
    fn fetches_the_profile_with_query_auth_and_casts_fields() {
        let url = "https://retroachievements.org/API/API_GetUserProfile.php?z=player%20one&y=key123&u=player%20one";
        let http = FakeHttp::default().route(
            url,
            200,
            json!({
                "User": "player one",
                "TotalPoints": "120",
                "Untracked": "0",
                "UserWallActive": 1,
                "ID": 5
            })
            .to_string(),
        );

        let profile = tauri::async_runtime::block_on(get_user_profile(&http, &auth())).unwrap();

        assert_eq!(
            profile,
            json!({ "user": "player one", "totalPoints": 120, "untracked": false, "userWallActive": true, "id": 5 })
        );
    }

    #[test]
    fn reports_http_errors_like_the_js_library() {
        let err = tauri::async_runtime::block_on(get_user_profile(&FakeHttp::default(), &auth()))
            .unwrap_err();
        assert_eq!(err, "HTTP Error: Status 404 Not Found");
    }

    #[test]
    fn looks_up_games_by_hash_and_skips_unknown_hashes() {
        assert_eq!(
            lookup_game_id("b4c6bcd0b0db9d2cc0f47e2fbb86a97b"),
            Some(30734)
        );
        let http = FakeHttp::default();
        let result = tauri::async_runtime::block_on(get_game_info_and_user_progress(
            &http,
            &auth(),
            "not-a-hash",
        ));
        assert_eq!(result, Ok(None));
        assert!(http.requests().is_empty());
    }
}
