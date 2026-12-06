//! IPS, BPS and UPS, the three patch formats ROM hacks and translations ship in.
//!
//! BPS and UPS carry CRC32s of the patch, the ROM it was made for and the result, so a patch
//! applied to the wrong ROM is refused instead of producing a broken game. IPS carries none.

use std::fmt;

/// A patch can describe a target of any size. Anything past this is a corrupt header, not a ROM.
const MAX_TARGET_SIZE: u64 = 512 * 1024 * 1024;
/// The IPS record offset that spells `EOF` and ends the record list.
const IPS_EOF: usize = 0x454f46;
/// BPS and UPS end with three little-endian CRC32s: source, target and the patch itself.
const FOOTER_SIZE: usize = 12;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PatchFormat {
    Ips,
    Bps,
    Ups,
}

#[derive(Debug, PartialEq, Eq)]
pub enum PatchError {
    UnknownFormat,
    Corrupt,
    WrongRom,
    AlreadyPatched,
    BadResult,
}

impl fmt::Display for PatchError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            PatchError::UnknownFormat => "This isn't an IPS, BPS or UPS patch.",
            PatchError::Corrupt => "The patch file is damaged or incomplete.",
            PatchError::WrongRom => {
                "This patch was made for a different version of the game. Check the patch's notes for the ROM it needs."
            }
            PatchError::AlreadyPatched => "This ROM already has the patch applied.",
            PatchError::BadResult => {
                "The patched game didn't match what the patch expects, so it was not saved."
            }
        })
    }
}

pub fn detect(patch: &[u8]) -> Option<PatchFormat> {
    match patch {
        [b'P', b'A', b'T', b'C', b'H', ..] => Some(PatchFormat::Ips),
        [b'B', b'P', b'S', b'1', ..] => Some(PatchFormat::Bps),
        [b'U', b'P', b'S', b'1', ..] => Some(PatchFormat::Ups),
        _ => None,
    }
}

/// The patched ROM. `source` is never modified.
pub fn apply(source: &[u8], patch: &[u8]) -> Result<Vec<u8>, PatchError> {
    match detect(patch).ok_or(PatchError::UnknownFormat)? {
        PatchFormat::Ips => apply_ips(source, patch),
        PatchFormat::Bps => apply_bps(source, patch),
        PatchFormat::Ups => apply_ups(source, patch),
    }
}

struct Reader<'a> {
    data: &'a [u8],
    pos: usize,
}

impl<'a> Reader<'a> {
    fn new(data: &'a [u8], pos: usize) -> Self {
        Reader { data, pos }
    }

    fn bytes(&mut self, len: usize) -> Result<&'a [u8], PatchError> {
        let end = self.pos.checked_add(len).ok_or(PatchError::Corrupt)?;
        let slice = self.data.get(self.pos..end).ok_or(PatchError::Corrupt)?;
        self.pos = end;
        Ok(slice)
    }

    fn byte(&mut self) -> Result<u8, PatchError> {
        Ok(self.bytes(1)?[0])
    }

    fn big_endian(&mut self, len: usize) -> Result<usize, PatchError> {
        Ok(self
            .bytes(len)?
            .iter()
            .fold(0, |value, &byte| (value << 8) | byte as usize))
    }

    /// The variable-length number BPS and UPS use, where each continuation adds one so no two
    /// encodings mean the same value.
    fn number(&mut self) -> Result<u64, PatchError> {
        let mut value: u64 = 0;
        let mut shift: u64 = 1;
        loop {
            let byte = self.byte()?;
            value = (byte as u64 & 0x7f)
                .checked_mul(shift)
                .and_then(|part| value.checked_add(part))
                .ok_or(PatchError::Corrupt)?;
            if byte & 0x80 != 0 {
                return Ok(value);
            }
            shift = shift.checked_shl(7).ok_or(PatchError::Corrupt)?;
            value = value.checked_add(shift).ok_or(PatchError::Corrupt)?;
        }
    }

    fn size(&mut self) -> Result<usize, PatchError> {
        let value = self.number()?;
        if value > MAX_TARGET_SIZE {
            return Err(PatchError::Corrupt);
        }
        Ok(value as usize)
    }
}

fn apply_ips(source: &[u8], patch: &[u8]) -> Result<Vec<u8>, PatchError> {
    let mut reader = Reader::new(patch, 5);
    let mut target = source.to_vec();
    loop {
        let offset = reader.big_endian(3)?;
        if offset == IPS_EOF {
            break;
        }
        let len = reader.big_endian(2)?;
        let (len, fill) = match len {
            0 => (reader.big_endian(2)?, Some(reader.byte()?)),
            _ => (len, None),
        };
        let end = offset + len;
        if target.len() < end {
            target.resize(end, 0);
        }
        match fill {
            Some(value) => target[offset..end].fill(value),
            None => target[offset..end].copy_from_slice(reader.bytes(len)?),
        }
    }
    if patch.len() - reader.pos == 3 {
        target.truncate(reader.big_endian(3)?);
    }
    Ok(target)
}

struct Footer {
    source_crc: u32,
    target_crc: u32,
}

/// Checks the patch's own CRC and that `source` is the ROM it was made for.
fn check_footer(source: &[u8], patch: &[u8]) -> Result<Footer, PatchError> {
    if patch.len() < 4 + FOOTER_SIZE {
        return Err(PatchError::Corrupt);
    }
    let crc_at = |at: usize| u32::from_le_bytes(patch[at..at + 4].try_into().unwrap());
    let footer_at = patch.len() - FOOTER_SIZE;
    if crc32fast::hash(&patch[..patch.len() - 4]) != crc_at(patch.len() - 4) {
        return Err(PatchError::Corrupt);
    }
    let footer = Footer {
        source_crc: crc_at(footer_at),
        target_crc: crc_at(footer_at + 4),
    };
    let actual = crc32fast::hash(source);
    if actual != footer.source_crc {
        return Err(if actual == footer.target_crc {
            PatchError::AlreadyPatched
        } else {
            PatchError::WrongRom
        });
    }
    Ok(footer)
}

fn check_result(target: Vec<u8>, footer: &Footer) -> Result<Vec<u8>, PatchError> {
    if crc32fast::hash(&target) != footer.target_crc {
        return Err(PatchError::BadResult);
    }
    Ok(target)
}

fn apply_bps(source: &[u8], patch: &[u8]) -> Result<Vec<u8>, PatchError> {
    let footer = check_footer(source, patch)?;
    let actions_end = patch.len() - FOOTER_SIZE;
    let mut reader = Reader::new(&patch[..actions_end], 4);
    let source_size = reader.size()?;
    let target_size = reader.size()?;
    let metadata_size = reader.size()?;
    reader.bytes(metadata_size)?;
    if source_size != source.len() {
        return Err(PatchError::WrongRom);
    }

    let mut target = Vec::with_capacity(target_size);
    let mut source_offset: usize = 0;
    let mut target_offset: usize = 0;
    while reader.pos < actions_end {
        let data = reader.number()?;
        let len = ((data >> 2) + 1) as usize;
        if target.len() + len > target_size {
            return Err(PatchError::Corrupt);
        }
        match data & 3 {
            0 => {
                let start = target.len();
                let bytes = source.get(start..start + len).ok_or(PatchError::Corrupt)?;
                target.extend_from_slice(bytes);
            }
            1 => target.extend_from_slice(reader.bytes(len)?),
            2 => {
                source_offset = relative(source_offset, reader.number()?)?;
                let end = source_offset.checked_add(len).ok_or(PatchError::Corrupt)?;
                let bytes = source.get(source_offset..end).ok_or(PatchError::Corrupt)?;
                target.extend_from_slice(bytes);
                source_offset = end;
            }
            _ => {
                target_offset = relative(target_offset, reader.number()?)?;
                if target_offset >= target.len() {
                    return Err(PatchError::Corrupt);
                }
                // The copy may overlap the bytes it writes, which repeats a run, so it goes byte by byte.
                for _ in 0..len {
                    target.push(target[target_offset]);
                    target_offset += 1;
                }
            }
        }
    }
    if target.len() != target_size {
        return Err(PatchError::Corrupt);
    }
    check_result(target, &footer)
}

/// A BPS copy offset moves by a signed delta whose low bit is the sign.
fn relative(offset: usize, delta: u64) -> Result<usize, PatchError> {
    let distance = usize::try_from(delta >> 1).map_err(|_| PatchError::Corrupt)?;
    let moved = match delta & 1 {
        0 => offset.checked_add(distance),
        _ => offset.checked_sub(distance),
    };
    moved.ok_or(PatchError::Corrupt)
}

fn apply_ups(source: &[u8], patch: &[u8]) -> Result<Vec<u8>, PatchError> {
    let footer = check_footer(source, patch)?;
    let hunks_end = patch.len() - FOOTER_SIZE;
    let mut reader = Reader::new(&patch[..hunks_end], 4);
    let source_size = reader.size()?;
    let target_size = reader.size()?;
    if source_size != source.len() {
        return Err(PatchError::WrongRom);
    }

    let mut target = source.to_vec();
    target.resize(target_size, 0);
    let mut pos: usize = 0;
    while reader.pos < hunks_end {
        pos = pos.checked_add(reader.size()?).ok_or(PatchError::Corrupt)?;
        loop {
            let xor = reader.byte()?;
            if let Some(byte) = target.get_mut(pos) {
                *byte ^= xor;
            }
            pos += 1;
            if xor == 0 {
                break;
            }
        }
    }
    check_result(target, &footer)
}

#[cfg(test)]
pub mod tests {
    use super::*;

    fn number(mut value: u64) -> Vec<u8> {
        let mut out = Vec::new();
        loop {
            let low = (value & 0x7f) as u8;
            value >>= 7;
            if value == 0 {
                out.push(low | 0x80);
                return out;
            }
            out.push(low);
            value -= 1;
        }
    }

    fn with_footer(mut patch: Vec<u8>, source: &[u8], target: &[u8]) -> Vec<u8> {
        patch.extend(crc32fast::hash(source).to_le_bytes());
        patch.extend(crc32fast::hash(target).to_le_bytes());
        patch.extend(crc32fast::hash(&patch).to_le_bytes());
        patch
    }

    /// A UPS patch from `source` to `target`, encoded per the spec rather than by the decoder.
    pub fn ups(source: &[u8], target: &[u8]) -> Vec<u8> {
        let mut patch = b"UPS1".to_vec();
        patch.extend(number(source.len() as u64));
        patch.extend(number(target.len() as u64));
        let at = |data: &[u8], i: usize| data.get(i).copied().unwrap_or(0);
        let mut last = 0;
        let mut i = 0;
        while i < target.len() {
            if at(source, i) == target[i] {
                i += 1;
                continue;
            }
            patch.extend(number((i - last) as u64));
            while i < target.len() && at(source, i) != target[i] {
                patch.push(at(source, i) ^ target[i]);
                i += 1;
            }
            patch.push(0);
            i += 1;
            last = i;
        }
        with_footer(patch, source, target)
    }

    fn bps_header(source: &[u8], target: &[u8]) -> Vec<u8> {
        let mut patch = b"BPS1".to_vec();
        patch.extend(number(source.len() as u64));
        patch.extend(number(target.len() as u64));
        patch.extend(number(3));
        patch.extend(b"md!");
        patch
    }

    fn action(command: u64, len: usize) -> Vec<u8> {
        number(((len as u64 - 1) << 2) | command)
    }

    fn rom() -> Vec<u8> {
        (0..64u8).collect()
    }

    #[test]
    fn detects_formats_by_magic() {
        assert_eq!(detect(b"PATCHEOF"), Some(PatchFormat::Ips));
        assert_eq!(detect(b"BPS1...."), Some(PatchFormat::Bps));
        assert_eq!(detect(b"UPS1...."), Some(PatchFormat::Ups));
        assert_eq!(apply(&rom(), b"PK\x03\x04"), Err(PatchError::UnknownFormat));
    }

    #[test]
    fn ips_writes_records_rle_runs_and_grows_the_rom() {
        let mut patch = b"PATCH".to_vec();
        patch.extend([0, 0, 2, 0, 3, 0xaa, 0xbb, 0xcc]);
        patch.extend([0, 0, 10, 0, 0, 0, 4, 0xff]);
        patch.extend([0, 0, 66, 0, 2, 1, 2]);
        patch.extend(b"EOF");
        let patched = apply(&rom(), &patch).unwrap();

        let mut expected = rom();
        expected[2..5].copy_from_slice(&[0xaa, 0xbb, 0xcc]);
        expected[10..14].fill(0xff);
        expected.extend([0, 0, 1, 2]);
        assert_eq!(patched, expected);
    }

    #[test]
    fn ips_truncates_when_the_patch_asks() {
        let mut patch = b"PATCH".to_vec();
        patch.extend(b"EOF");
        patch.extend([0, 0, 16]);
        assert_eq!(apply(&rom(), &patch).unwrap(), rom()[..16]);
    }

    #[test]
    fn ips_without_eof_is_corrupt() {
        let mut patch = b"PATCH".to_vec();
        patch.extend([0, 0, 2, 0, 3, 0xaa]);
        assert_eq!(apply(&rom(), &patch), Err(PatchError::Corrupt));
    }

    #[test]
    fn ups_changes_bytes_and_resizes() {
        let source = rom();
        let mut target = source.clone();
        target[0] = 0xee;
        target[30..33].copy_from_slice(b"hey");
        target.extend(b"tail");
        assert_eq!(apply(&source, &ups(&source, &target)).unwrap(), target);

        let shorter = &source[..40];
        assert_eq!(apply(&source, &ups(&source, shorter)).unwrap(), shorter);
    }

    #[test]
    fn bps_runs_all_four_actions() {
        let source = rom();
        let mut target = Vec::new();
        target.extend(&source[..8]);
        target.extend(b"NEW");
        target.extend(&source[40..44]);
        target.extend([41, 42, 43, 41, 42, 43, 41, 42]);

        let mut patch = bps_header(&source, &target);
        patch.extend(action(0, 8));
        patch.extend(action(1, 3));
        patch.extend(b"NEW");
        patch.extend(action(2, 4));
        patch.extend(number(40 << 1));
        patch.extend(action(3, 8));
        patch.extend(number(12 << 1));
        let patch = with_footer(patch, &source, &target);

        assert_eq!(apply(&source, &patch).unwrap(), target);
    }

    #[test]
    fn checksummed_patches_refuse_the_wrong_rom() {
        let source = rom();
        let mut target = source.clone();
        target[5] = 0;
        let patch = ups(&source, &target);

        let mut other = source.clone();
        other[63] = 0;
        assert_eq!(apply(&other, &patch), Err(PatchError::WrongRom));
        assert_eq!(apply(&target, &patch), Err(PatchError::AlreadyPatched));
    }

    #[test]
    fn checksummed_patches_refuse_damage() {
        let source = rom();
        let mut target = source.clone();
        target[5] = 0;
        let mut patch = ups(&source, &target);
        patch[6] ^= 1;
        assert_eq!(apply(&source, &patch), Err(PatchError::Corrupt));
        assert_eq!(apply(&source, &patch[..10]), Err(PatchError::Corrupt));
    }
}
