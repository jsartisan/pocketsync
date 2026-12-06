//! Steam's binary KeyValues, the format of `userdata/<id>/config/shortcuts.vdf`.

const MAP: u8 = 0x00;
const STRING: u8 = 0x01;
const INT32: u8 = 0x02;
const END: u8 = 0x08;

#[derive(Debug, Clone, PartialEq)]
pub enum VdfValue {
    Str(String),
    Int(i32),
    Map(VdfMap),
}

/// Entries in file order, which is the order Steam shows shortcuts in.
pub type VdfMap = Vec<(String, VdfValue)>;

pub fn get<'a>(map: &'a VdfMap, key: &str) -> Option<&'a VdfValue> {
    map.iter().find(|(k, _)| k == key).map(|(_, value)| value)
}

struct Reader<'a> {
    data: &'a [u8],
    offset: usize,
}

impl Reader<'_> {
    fn cstring(&mut self) -> Result<String, String> {
        let rest = &self.data[self.offset..];
        let end = rest
            .iter()
            .position(|&byte| byte == 0)
            .ok_or("Unterminated string in binary VDF.")?;
        let text = String::from_utf8_lossy(&rest[..end]).into_owned();
        self.offset += end + 1;
        Ok(text)
    }

    fn map(&mut self) -> Result<VdfMap, String> {
        let mut map = VdfMap::new();
        while self.offset < self.data.len() {
            let kind = self.data[self.offset];
            self.offset += 1;
            if kind == END {
                return Ok(map);
            }
            let key = self.cstring()?;
            let value = match kind {
                MAP => VdfValue::Map(self.map()?),
                STRING => VdfValue::Str(self.cstring()?),
                INT32 => {
                    let bytes = self
                        .data
                        .get(self.offset..self.offset + 4)
                        .ok_or("Truncated int in binary VDF.")?;
                    self.offset += 4;
                    VdfValue::Int(i32::from_le_bytes(bytes.try_into().expect("four bytes")))
                }
                other => return Err(format!("Unknown binary VDF type 0x{other:x}.")),
            };
            map.push((key, value));
        }
        Ok(map)
    }
}

pub fn parse(data: &[u8]) -> Result<VdfMap, String> {
    Reader { data, offset: 0 }.map()
}

fn write_map(out: &mut Vec<u8>, map: &VdfMap) {
    let cstring = |out: &mut Vec<u8>, text: &str| {
        out.extend_from_slice(text.as_bytes());
        out.push(0);
    };
    for (key, value) in map {
        match value {
            VdfValue::Str(text) => {
                out.push(STRING);
                cstring(out, key);
                cstring(out, text);
            }
            VdfValue::Int(int) => {
                out.push(INT32);
                cstring(out, key);
                out.extend_from_slice(&int.to_le_bytes());
            }
            VdfValue::Map(inner) => {
                out.push(MAP);
                cstring(out, key);
                write_map(out, inner);
                out.push(END);
            }
        }
    }
}

pub fn serialize(map: &VdfMap) -> Vec<u8> {
    let mut out = Vec::new();
    write_map(&mut out, map);
    out.push(END);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_nested_maps_strings_and_negative_ints() {
        let shortcut = vec![
            ("appid".to_string(), VdfValue::Int(-123_456_789)),
            ("AppName".into(), VdfValue::Str("Firefox".into())),
            ("Exe".into(), VdfValue::Str("\"/usr/bin/firefox\"".into())),
            (
                "tags".into(),
                VdfValue::Map(vec![("0".into(), VdfValue::Str("Browsers".into()))]),
            ),
        ];
        let data = vec![(
            "shortcuts".to_string(),
            VdfValue::Map(vec![("0".into(), VdfValue::Map(shortcut))]),
        )];
        assert_eq!(parse(&serialize(&data)).unwrap(), data);
    }

    #[test]
    fn rejects_unknown_types() {
        assert_eq!(
            parse(&[0x07, b'a', 0]).unwrap_err(),
            "Unknown binary VDF type 0x7."
        );
    }
}
