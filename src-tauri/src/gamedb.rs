use std::collections::HashMap;
use std::sync::OnceLock;

use serde::Deserialize;

/// The fields of a RetroAchievements game that the library shows.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: u64,
    pub title: String,
    pub num_achievements: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GameDb {
    games: Vec<Game>,
    hash_map: HashMap<String, usize>,
}

fn database() -> &'static GameDb {
    static DB: OnceLock<GameDb> = OnceLock::new();
    DB.get_or_init(|| {
        serde_json::from_str(include_str!("../../src/data/ra/all-games.json"))
            .expect("all-games.json is valid")
    })
}

/// The game whose RetroAchievements hash this is, from the database `pnpm build:game-db` writes.
pub fn lookup(ra_hash: &str) -> Option<&'static Game> {
    let db = database();
    db.hash_map
        .get(ra_hash)
        .and_then(|&index| db.games.get(index))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_games_by_ra_hash() {
        let game = lookup("b4c6bcd0b0db9d2cc0f47e2fbb86a97b").unwrap();
        assert_eq!(game.title, "~Hack~ ~Demo~ Gatoslip: Chapter 0");
        assert_eq!(game.num_achievements, 28);
        assert!(lookup("00000000000000000000000000000000").is_none());
    }
}
