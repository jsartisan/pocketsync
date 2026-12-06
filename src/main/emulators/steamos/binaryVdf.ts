/** Steam's binary KeyValues, the format of `userdata/<id>/config/shortcuts.vdf`. */
export type VdfValue = string | number | VdfMap;
export type VdfMap = { [key: string]: VdfValue };

const MAP = 0x00;
const STRING = 0x01;
const INT32 = 0x02;
const END = 0x08;

export function parseBinaryVdf(data: Buffer): VdfMap {
  let offset = 0;
  const readCString = () => {
    const end = data.indexOf(0, offset);
    if (end < 0) throw new Error('Unterminated string in binary VDF.');
    const text = data.toString('utf8', offset, end);
    offset = end + 1;
    return text;
  };
  const readMap = (): VdfMap => {
    const map: VdfMap = {};
    while (offset < data.length) {
      const type = data[offset++];
      if (type === END) return map;
      const key = readCString();
      if (type === MAP) map[key] = readMap();
      else if (type === STRING) map[key] = readCString();
      else if (type === INT32) {
        map[key] = data.readInt32LE(offset);
        offset += 4;
      } else throw new Error(`Unknown binary VDF type 0x${type.toString(16)}.`);
    }
    return map;
  };
  return readMap();
}

export function serializeBinaryVdf(map: VdfMap): Buffer {
  const parts: Buffer[] = [];
  const cstring = (text: string) => Buffer.concat([Buffer.from(text, 'utf8'), Buffer.from([0])]);
  const writeMap = (entries: VdfMap) => {
    for (const [key, value] of Object.entries(entries)) {
      if (typeof value === 'string') {
        parts.push(Buffer.from([STRING]), cstring(key), cstring(value));
      } else if (typeof value === 'number') {
        const int = Buffer.alloc(4);
        int.writeInt32LE(value | 0);
        parts.push(Buffer.from([INT32]), cstring(key), int);
      } else {
        parts.push(Buffer.from([MAP]), cstring(key));
        writeMap(value);
        parts.push(Buffer.from([END]));
      }
    }
  };
  writeMap(map);
  parts.push(Buffer.from([END]));
  return Buffer.concat(parts);
}
