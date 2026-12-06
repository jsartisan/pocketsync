use std::ffi::{c_char, c_int, c_void, CStr, CString};
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;
use std::sync::Once;

extern "C" {
    fn pocketsync_rc_install_filereader();

    fn pocketsync_rc_hash(
        hash: *mut c_char,
        console_id: u32,
        path: *const c_char,
        buffer: *const u8,
        buffer_size: usize,
        error: *mut c_char,
    ) -> c_int;
}

/// The RetroAchievements hash rcheevos computes for a ROM. `path` names the file to read, or,
/// with `buffer`, only lends its extension so rcheevos picks the right algorithm.
pub fn ra_hash(console_id: u32, path: &str, buffer: Option<&[u8]>) -> Result<String, String> {
    static INSTALL: Once = Once::new();
    // SAFETY: registers the file callbacks below once, before any hash runs.
    INSTALL.call_once(|| unsafe { pocketsync_rc_install_filereader() });
    let path = CString::new(path).map_err(|_| "The file path contains a NUL byte".to_string())?;
    let (data, size) = buffer.map_or((std::ptr::null(), 0), |bytes| (bytes.as_ptr(), bytes.len()));
    let mut hash = [0 as c_char; 33];
    let mut error = [0 as c_char; 256];
    // SAFETY: the shim writes at most 33 bytes to `hash` and 256 to `error`, and reads `size`
    // bytes of `data`, which outlive the call.
    let ok = unsafe {
        pocketsync_rc_hash(
            hash.as_mut_ptr(),
            console_id,
            path.as_ptr(),
            data,
            size,
            error.as_mut_ptr(),
        )
    };
    // SAFETY: rcheevos NUL-terminates both buffers.
    let text = |chars: &[c_char]| {
        unsafe { CStr::from_ptr(chars.as_ptr()) }
            .to_string_lossy()
            .into_owned()
    };
    if ok != 0 {
        return Ok(text(&hash));
    }
    let message = text(&error);
    Err(if message.is_empty() {
        "Failed to generate hash".to_string()
    } else {
        message
    })
}

/// rcheevos opens every file it hashes through these, so paths go through `storage::open`.
#[no_mangle]
extern "C" fn pocketsync_file_open(path: *const c_char) -> *mut c_void {
    // SAFETY: rcheevos passes a NUL-terminated UTF-8 path.
    let path = unsafe { CStr::from_ptr(path) }.to_string_lossy();
    match crate::storage::open(Path::new(path.as_ref())) {
        Ok(file) => Box::into_raw(Box::new(file)).cast(),
        Err(_) => std::ptr::null_mut(),
    }
}

/// # Safety
/// `handle` comes from `pocketsync_file_open` and has not been closed.
unsafe fn file<'a>(handle: *mut c_void) -> &'a mut File {
    &mut *handle.cast::<File>()
}

#[no_mangle]
extern "C" fn pocketsync_file_seek(handle: *mut c_void, offset: i64, origin: c_int) {
    let from = match origin {
        0 => SeekFrom::Start(offset.max(0) as u64),
        1 => SeekFrom::Current(offset),
        _ => SeekFrom::End(offset),
    };
    // SAFETY: see `file`.
    let _ = unsafe { file(handle) }.seek(from);
}

#[no_mangle]
extern "C" fn pocketsync_file_tell(handle: *mut c_void) -> i64 {
    // SAFETY: see `file`.
    unsafe { file(handle) }
        .stream_position()
        .map_or(-1, |position| position as i64)
}

#[no_mangle]
extern "C" fn pocketsync_file_read(handle: *mut c_void, buffer: *mut c_void, size: usize) -> usize {
    // SAFETY: rcheevos hands a buffer of at least `size` writable bytes.
    let buffer = unsafe { std::slice::from_raw_parts_mut(buffer.cast::<u8>(), size) };
    // SAFETY: see `file`.
    let file = unsafe { file(handle) };
    let mut filled = 0;
    while filled < size {
        match file.read(&mut buffer[filled..]) {
            Ok(0) | Err(_) => break,
            Ok(read) => filled += read,
        }
    }
    filled
}

#[no_mangle]
extern "C" fn pocketsync_file_close(handle: *mut c_void) {
    // SAFETY: rcheevos closes each handle once.
    drop(unsafe { Box::from_raw(handle.cast::<File>()) });
}

#[cfg(test)]
mod tests {
    use super::*;

    const NES: u32 = 7;
    const GAMECUBE: u32 = 16;

    #[test]
    fn hashes_a_buffer_using_the_filename_extension() {
        assert_eq!(
            ra_hash(NES, "Game.nes", Some(b"hello")).unwrap(),
            "5d41402abc4b2a76b9719d911017c592"
        );
    }

    #[test]
    fn reports_rcheevos_errors() {
        let err = ra_hash(GAMECUBE, "Game.iso", Some(b"hello")).unwrap_err();
        assert_eq!(err, "Could not open file");
        assert_eq!(
            ra_hash(4, "/no/such/file.gb", None).unwrap_err(),
            "Could not open file"
        );
    }

    fn gen(len: usize, seed: u32) -> Vec<u8> {
        (0..len as u32).map(|i| (i * 7 + seed) as u8).collect()
    }

    fn concat(parts: &[&[u8]]) -> Vec<u8> {
        parts.concat()
    }

    fn swap(data: &[u8], size: usize) -> Vec<u8> {
        data.chunks(size)
            .flat_map(|chunk| chunk.iter().rev().copied())
            .collect()
    }

    fn nds() -> Vec<u8> {
        let mut rom = gen(0x7000, 8);
        rom[..0x200].fill(0);
        rom[..12].copy_from_slice(b"POCKETSYNCDS");
        for (offset, value) in [
            (0x20, 0x4000u32),
            (0x2c, 0x800),
            (0x30, 0x5000),
            (0x3c, 0x400),
            (0x68, 0x6000),
        ] {
            rom[offset..offset + 4].copy_from_slice(&value.to_le_bytes());
        }
        rom
    }

    /// Expected hashes come from `node-rcheevos`, the hasher the Electron build used.
    #[test]
    fn matches_node_rcheevos_on_each_system() {
        let z64 = concat(&[&[0x80, 0x37, 0x12, 0x40], &gen(4092, 3)]);
        let cases: Vec<(u32, &str, Vec<u8>, &str)> = vec![
            (
                7,
                "Game.nes",
                concat(&[b"NES\x1a", &[0; 12], &gen(16384, 1)]),
                "81d7e2e0676b5370bc84582d842de8d0",
            ),
            (
                3,
                "Game.sfc",
                concat(&[&[0; 512], &gen(65536, 2)]),
                "fd06f831e748ec324f1b2fdff6d6b1be",
            ),
            (
                2,
                "Game.z64",
                z64.clone(),
                "ed2163c554d145a67ca50315e161984b",
            ),
            (
                2,
                "Game.v64",
                swap(&z64, 2),
                "ed2163c554d145a67ca50315e161984b",
            ),
            (
                2,
                "Game.n64",
                swap(&z64, 4),
                "ed2163c554d145a67ca50315e161984b",
            ),
            (
                13,
                "Game.lnx",
                concat(&[b"LYNX\0", &[0; 59], &gen(4096, 4)]),
                "51577827d1b2e117322448e8563f36ea",
            ),
            (
                1,
                "Game.md",
                gen(8192, 5),
                "1a6732336f908145ad2b9d3b5ed0435f",
            ),
            (
                4,
                "Game.gb",
                gen(8192, 6),
                "74a803de0981672ef049889c3e731c34",
            ),
            (
                5,
                "Game.gba",
                gen(8192, 7),
                "0204fa365b8e429f158ce1a467aeb254",
            ),
            (18, "Game.nds", nds(), "2222bf5e0e739d0d85f5121620ad71c8"),
        ];
        for (console_id, filename, data, expected) in cases {
            assert_eq!(
                ra_hash(console_id, filename, Some(&data)).unwrap(),
                expected,
                "{filename}"
            );
        }
        assert_eq!(
            ra_hash(27, "/roms/arcade/pacman.zip", None).unwrap(),
            "64d1f88b9b276aece4b0edcc25b7a434"
        );
    }
}
