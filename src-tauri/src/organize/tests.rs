use super::*;
use crate::archive::tests::write_zip;

struct Library {
    dir: tempfile::TempDir,
    conn: Connection,
}

fn library() -> Library {
    let dir = tempfile::tempdir().unwrap();
    let conn = crate::db::open(&dir.path().join("romie.db")).unwrap();
    fs::create_dir(dir.path().join("Emulation")).unwrap();
    Library { dir, conn }
}

fn rom_bytes(seed: u8) -> Vec<u8> {
    (0..2048u32).map(|i| (i as u8) ^ seed).collect()
}

impl Library {
    fn root(&self) -> PathBuf {
        self.dir.path().join("Emulation")
    }

    fn write(&self, rel: &str, data: &[u8]) {
        let path = absolute(&self.root(), rel);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, data).unwrap();
    }

    fn exists(&self, rel: &str) -> bool {
        absolute(&self.root(), rel).exists()
    }

    fn plan(&self, rename: bool) -> OrganizePlan {
        let systems = db_systems(&self.conn).unwrap();
        plan(&self.root(), &systems, rename, "1000".to_string())
    }

    fn files(&self) -> Vec<String> {
        let mut found = Vec::new();
        collect_files(&self.root(), "", &mut found);
        found.sort();
        found
    }

    fn insert_row(&self, rel: &str, system: &str) {
        let path = absolute(&self.root(), rel).to_string_lossy().into_owned();
        let name = file_name(rel).to_string();
        self.conn
            .execute(
                "INSERT INTO roms (id, createdAt, updatedAt, system, displayName, region, filePath,
                                   filename, romFilename, size, md5, fileCrc32, verified, tags)
                 VALUES (?1, 0, 0, ?2, ?3, 'Unknown', ?4, ?3, ?3, 1, ?1, '0', 0, '[]')",
                params![rel, system, name, path],
            )
            .unwrap();
    }

    fn row_path(&self, id: &str) -> (String, String) {
        self.conn
            .query_row(
                "SELECT filePath, filename FROM roms WHERE id = ?1",
                [id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap()
    }
}

fn collect_files(root: &Path, dir: &str, out: &mut Vec<String>) {
    for entry in fs::read_dir(absolute(root, dir)).unwrap() {
        let entry = entry.unwrap();
        let rel = join(dir, &entry.file_name().to_string_lossy());
        if entry.file_type().unwrap().is_dir() {
            collect_files(root, &rel, out);
        } else {
            out.push(rel);
        }
    }
}

fn moves(plan: &OrganizePlan) -> Vec<(String, String)> {
    let mut all: Vec<_> = plan
        .units
        .iter()
        .flat_map(|unit| unit.moves.iter())
        .map(|mv| (mv.from.clone(), mv.to.clone()))
        .collect();
    all.sort();
    all
}

fn pairs(expected: &[(&str, &str)]) -> Vec<(String, String)> {
    let mut all: Vec<_> = expected
        .iter()
        .map(|(from, to)| (from.to_string(), to.to_string()))
        .collect();
    all.sort();
    all
}

fn messy_library() -> Library {
    let lib = library();
    lib.write("Tetris.gb", &rom_bytes(1));
    lib.write("Tetris.srm", b"save");
    lib.write("Tetris.state2", b"state");
    lib.write("Game Boy/Pokemon/Red.gb", &rom_bytes(2));
    lib.write(
        "Sony/PS1/Final Fantasy VII/FF7.cue",
        b"FILE \"FF7 (Track 1).bin\" BINARY\nFILE \"FF7 (Track 2).bin\" BINARY\n",
    );
    lib.write(
        "Sony/PS1/Final Fantasy VII/FF7 (Track 1).bin",
        &rom_bytes(3),
    );
    lib.write(
        "Sony/PS1/Final Fantasy VII/FF7 (Track 2).bin",
        &rom_bytes(4),
    );
    lib.write(
        "Discs/Legend.m3u",
        b"Legend (Disc 1).chd\nLegend (Disc 2).chd\n",
    );
    lib.write("Discs/Legend (Disc 1).chd", &rom_bytes(5));
    lib.write("Discs/Legend (Disc 2).chd", &rom_bytes(6));
    lib.write("downloads/scph1001.bin", &rom_bytes(7));
    lib.write("readme.txt", b"hello");
    lib.write("roms/snes/Mario.sfc", &rom_bytes(8));
    lib.write("mame/sf2.zip", &rom_bytes(9));
    write_zip(
        &absolute(&lib.root(), "Advance.zip"),
        &[("Advance Wars.gba", &rom_bytes(10))],
    );
    write_zip(
        &absolute(&lib.root(), "photos.zip"),
        &[("beach.jpg", b"jpg")],
    );
    lib.write(
        "Kingdom.iso",
        &crate::organize::discs::tests::playstation_iso("BOOT2 = cdrom0:\\SLUS_1;1", "PLAYSTATION"),
    );
    lib.write("Zelda [0100ABCD12345800].nsp", &rom_bytes(11));
    lib.write("bios/gba_bios.bin", &rom_bytes(12));
    lib.write("prod.keys", b"keys");
    lib.write("title.keys", b"keys");
    lib.write("downloads/ps2-0200a-20040614.bin", &rom_bytes(13));
    lib.write("media/gb/covers/Tetris.png", b"png");
    lib
}

#[test]
fn plans_the_standard_layout_for_a_messy_library() {
    let lib = messy_library();
    let plan = lib.plan(false);

    assert_eq!(
        moves(&plan),
        pairs(&[
            ("Tetris.gb", "roms/gb/Tetris.gb"),
            ("Tetris.srm", "saves/retroarch/gb/Tetris.srm"),
            ("Tetris.state2", "states/retroarch/gb/Tetris.state2"),
            ("Game Boy/Pokemon/Red.gb", "roms/gb/Pokemon/Red.gb"),
            (
                "Sony/PS1/Final Fantasy VII/FF7.cue",
                "roms/psx/Final Fantasy VII/FF7.cue"
            ),
            (
                "Sony/PS1/Final Fantasy VII/FF7 (Track 1).bin",
                "roms/psx/Final Fantasy VII/FF7 (Track 1).bin"
            ),
            (
                "Sony/PS1/Final Fantasy VII/FF7 (Track 2).bin",
                "roms/psx/Final Fantasy VII/FF7 (Track 2).bin"
            ),
            ("downloads/scph1001.bin", "bios/scph1001.bin"),
            (
                "downloads/ps2-0200a-20040614.bin",
                "bios/ps2-0200a-20040614.bin"
            ),
            ("prod.keys", "bios/switch/prod.keys"),
            ("title.keys", "bios/switch/title.keys"),
            ("mame/sf2.zip", "roms/arcade/sf2.zip"),
            ("Advance.zip", "roms/gba/Advance.zip"),
            ("Kingdom.iso", "roms/ps2/Kingdom.iso"),
            (
                "Zelda [0100ABCD12345800].nsp",
                "roms/switch/Zelda [0100ABCD12345800].nsp"
            ),
        ])
    );
    assert_eq!(plan.in_place, 1, "roms/snes/Mario.sfc is already in place");
    let mut unknown = plan.unknown.clone();
    unknown.sort();
    assert_eq!(
        unknown,
        [
            "Discs/Legend (Disc 1).chd",
            "Discs/Legend (Disc 2).chd",
            "Discs/Legend.m3u",
            "photos.zip",
            "readme.txt"
        ],
        "discs whose system is unknown stay together, and so do files that aren't games"
    );
    assert_eq!(plan.unknown_count, 5);
    assert!(plan.left.is_empty());
    let ff7 = plan
        .units
        .iter()
        .find(|unit| unit.system.as_deref() == Some("psx"))
        .unwrap();
    assert_eq!(ff7.moves.len(), 3, "a cue and its tracks move as one game");
}

#[test]
fn a_disc_set_in_a_system_folder_moves_together() {
    let lib = library();
    lib.write(
        "PlayStation/Legend.m3u",
        b"Legend (Disc 1).cue\nLegend (Disc 2).cue\n",
    );
    for disc in 1..=2 {
        lib.write(
            &format!("PlayStation/Legend (Disc {disc}).cue"),
            format!("FILE \"Legend (Disc {disc}).bin\" BINARY\n").as_bytes(),
        );
        lib.write(
            &format!("PlayStation/Legend (Disc {disc}).bin"),
            &rom_bytes(disc),
        );
    }
    let plan = lib.plan(false);
    assert_eq!(plan.units.len(), 1);
    assert_eq!(plan.units[0].moves.len(), 5);
    assert!(plan.units[0]
        .moves
        .iter()
        .all(|mv| mv.to.starts_with("roms/psx/Legend")));
}

#[test]
fn the_library_row_decides_the_system_of_an_imported_file() {
    let lib = library();
    lib.write("misc/Game.iso", &rom_bytes(1));
    lib.insert_row("misc/Game.iso", "gc");
    let plan = lib.plan(false);
    assert_eq!(
        moves(&plan),
        pairs(&[("misc/Game.iso", "roms/gc/Game.iso")])
    );
}

#[test]
fn leaves_a_file_where_another_already_sits() {
    let lib = library();
    lib.write("Tetris.gb", &rom_bytes(1));
    lib.write("roms/gb/Tetris.gb", &rom_bytes(2));
    lib.write("old/Copy.gb", &rom_bytes(3));
    lib.write("roms/gb/Copy.gb", &rom_bytes(3));
    lib.write("PS1/Escape.cue", b"FILE \"../Escape.bin\" BINARY\n");
    lib.write("Escape.bin", &rom_bytes(4));
    let plan = lib.plan(false);
    assert!(plan.units.is_empty());
    let mut left: Vec<_> = plan
        .left
        .iter()
        .map(|item| (item.path.as_str(), item.reason.as_str()))
        .collect();
    left.sort();
    assert_eq!(
        left,
        [
            ("PS1/Escape.cue", "It lists files outside its own folder"),
            ("Tetris.gb", "Another file is already at roms/gb/Tetris.gb"),
            (
                "old/Copy.gb",
                "An identical copy is already at roms/gb/Copy.gb"
            ),
        ]
    );
}

#[test]
fn two_files_that_would_land_on_one_path_both_stay() {
    let lib = library();
    lib.write("a/Tetris.gb", &rom_bytes(1));
    lib.write("b/Tetris.gb", &rom_bytes(2));
    let plan = lib.plan(false);
    assert_eq!(moves(&plan), pairs(&[("a/Tetris.gb", "roms/gb/Tetris.gb")]));
    assert_eq!(plan.left.len(), 1);
    assert_eq!(plan.left[0].path, "b/Tetris.gb");
}

#[test]
fn apply_moves_files_updates_rows_and_undo_puts_everything_back() {
    let lib = messy_library();
    lib.insert_row("Tetris.gb", "gb");
    let before = lib.files();
    let plan = lib.plan(false);

    let result = apply(&lib.root(), &plan, &lib.conn).unwrap();
    assert_eq!(result.moved_units, plan.units.len());
    assert_eq!(result.moved_files, moves(&plan).len());
    assert!(result.failed.is_empty());
    assert!(lib.exists("roms/psx/Final Fantasy VII/FF7 (Track 2).bin"));
    assert!(lib.exists("saves/retroarch/gb/Tetris.srm"));
    assert!(lib.exists("readme.txt"), "unknown files stay");
    assert!(
        !lib.exists("Sony"),
        "folders a move emptied are removed, and only those"
    );
    assert!(lib.exists("Discs/Legend.m3u"));
    let (path, filename) = lib.row_path("Tetris.gb");
    assert_eq!(
        path,
        absolute(&lib.root(), "roms/gb/Tetris.gb").to_string_lossy()
    );
    assert_eq!(filename, "Tetris.gb");
    assert_eq!(
        last(&lib.root()),
        Some(LastOrganize {
            id: "1000".into(),
            files: result.moved_files,
            at: 1000
        })
    );

    let again = lib.plan(false);
    assert!(again.units.is_empty(), "a second run has nothing to move");

    let undone = undo(&lib.root(), &lib.conn).unwrap();
    assert_eq!(undone.restored, result.moved_files);
    assert!(undone.skipped.is_empty());
    let mut after = lib.files();
    after.retain(|rel| !rel.starts_with("pocketsync/"));
    assert_eq!(after, before);
    assert_eq!(
        lib.row_path("Tetris.gb").0,
        absolute(&lib.root(), "Tetris.gb").to_string_lossy()
    );
    assert_eq!(
        last(&lib.root()),
        None,
        "an undone run can't be undone twice"
    );
}

#[test]
fn apply_skips_a_game_that_changed_since_the_preview() {
    let lib = library();
    lib.write("Tetris.gb", &rom_bytes(1));
    lib.write("Mario.sfc", &rom_bytes(2));
    let plan = lib.plan(false);
    fs::remove_file(absolute(&lib.root(), "Mario.sfc")).unwrap();
    lib.write("roms/gb/Tetris.gb", &rom_bytes(3));
    let result = apply(&lib.root(), &plan, &lib.conn).unwrap();
    assert_eq!(result.moved_units, 0);
    assert_eq!(result.failed.len(), 2);
    assert!(lib.exists("Tetris.gb"));
}

#[test]
fn undo_leaves_a_file_whose_old_place_is_taken() {
    let lib = library();
    lib.write("Tetris.gb", &rom_bytes(1));
    let plan = lib.plan(false);
    apply(&lib.root(), &plan, &lib.conn).unwrap();
    lib.write("Tetris.gb", &rom_bytes(2));
    let undone = undo(&lib.root(), &lib.conn).unwrap();
    assert_eq!(undone.restored, 0);
    assert_eq!(undone.skipped, ["Tetris.gb"]);
    assert!(lib.exists("roms/gb/Tetris.gb"));
}

#[test]
fn renaming_tidies_names_and_carries_saves_and_media_along() {
    let lib = library();
    lib.write("Pokemon_Red_(U)_[!].gb", &rom_bytes(1));
    lib.write("Pokemon_Red_(U)_[!].srm", b"save");
    lib.write("media/gb/covers/Pokemon_Red_(U)_[!].png", b"png");
    lib.write("media/gb/steam/grid/Pokemon_Red_(U)_[!].jpg", b"jpg");
    lib.write("states/retroarch/gb/Pokemon_Red_(U)_[!].state.auto", b"st");
    lib.write("mame/sf2_jp.zip", &rom_bytes(2));
    lib.insert_row("Pokemon_Red_(U)_[!].gb", "gb");

    let plan = lib.plan(true);
    assert_eq!(
        moves(&plan),
        pairs(&[
            ("Pokemon_Red_(U)_[!].gb", "roms/gb/Pokemon Red (USA).gb"),
            (
                "Pokemon_Red_(U)_[!].srm",
                "saves/retroarch/gb/Pokemon Red (USA).srm"
            ),
            (
                "media/gb/covers/Pokemon_Red_(U)_[!].png",
                "media/gb/covers/Pokemon Red (USA).png"
            ),
            (
                "media/gb/steam/grid/Pokemon_Red_(U)_[!].jpg",
                "media/gb/steam/grid/Pokemon Red (USA).jpg"
            ),
            (
                "states/retroarch/gb/Pokemon_Red_(U)_[!].state.auto",
                "states/retroarch/gb/Pokemon Red (USA).state.auto"
            ),
            ("mame/sf2_jp.zip", "roms/arcade/sf2_jp.zip"),
        ]),
        "arcade sets keep their names, which MAME looks them up by"
    );

    apply(&lib.root(), &plan, &lib.conn).unwrap();
    let (path, filename) = lib.row_path("Pokemon_Red_(U)_[!].gb");
    assert!(path.ends_with("Pokemon Red (USA).gb"));
    assert_eq!(filename, "Pokemon Red (USA).gb");
}
