const SAMPLED_PREFIX = 'sampled:';

export type HashRow = { label: string; hash: string };

/** The RetroAchievements hash when there is one, else the file's MD5 or, for a disc image
 * imported without reading all of it, its sampled fingerprint. */
export function getHashRow(rom: { ramd5?: string | null; md5: string }): HashRow {
  if (rom.ramd5) return { label: 'Hash', hash: rom.ramd5 };
  if (rom.md5.startsWith(SAMPLED_PREFIX)) {
    return { label: 'Fingerprint', hash: rom.md5.slice(SAMPLED_PREFIX.length) };
  }
  return { label: 'MD5', hash: rom.md5 };
}
