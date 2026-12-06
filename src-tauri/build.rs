use std::{env, fs, path::Path};

/// Embeds the SQL migrations that drizzle-kit writes, in journal order, so both shells
/// apply the same files to the same database.
fn main() {
    let drizzle = Path::new(env!("CARGO_MANIFEST_DIR")).join("../drizzle");
    let journal_path = drizzle.join("meta/_journal.json");
    println!("cargo:rerun-if-changed={}", drizzle.display());

    let journal: serde_json::Value =
        serde_json::from_str(&fs::read_to_string(&journal_path).expect("read drizzle journal"))
            .expect("parse drizzle journal");

    let mut out = String::from("pub const MIGRATIONS: &[Migration] = &[\n");
    for entry in journal["entries"].as_array().expect("journal entries") {
        let tag = entry["tag"].as_str().expect("tag");
        let when = entry["when"].as_i64().expect("when");
        let file = drizzle
            .join(format!("{tag}.sql"))
            .canonicalize()
            .expect("migration file");
        out.push_str(&format!(
            "    Migration {{ tag: {tag:?}, created_at: {when}, sql: include_str!({:?}) }},\n",
            file.display().to_string()
        ));
    }
    out.push_str("];\n");

    fs::write(
        Path::new(&env::var("OUT_DIR").unwrap()).join("migrations.rs"),
        out,
    )
    .expect("write migrations.rs");
    build_rcheevos();
    tauri_build::build()
}

/// Compiles the vendored rcheevos hashing sources, so RetroAchievements hashes come from the
/// same C code RetroArch and the Electron build use.
fn build_rcheevos() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("vendor/rcheevos");
    println!("cargo:rerun-if-changed={}", root.display());
    let sources = [
        "src/rc_compat.c",
        "src/rc_util.c",
        "src/rhash/aes.c",
        "src/rhash/cdreader.c",
        "src/rhash/hash.c",
        "src/rhash/hash_disc.c",
        "src/rhash/hash_encrypted.c",
        "src/rhash/hash_rom.c",
        "src/rhash/hash_zip.c",
        "src/rhash/md5.c",
    ];
    let shim = Path::new(env!("CARGO_MANIFEST_DIR")).join("native/rhash.c");
    println!("cargo:rerun-if-changed={}", shim.display());
    cc::Build::new()
        .file(shim)
        .include(root.join("include"))
        .include(root.join("src"))
        .files(sources.iter().map(|file| root.join(file)))
        .warnings(false)
        .compile("rcheevos");
}
