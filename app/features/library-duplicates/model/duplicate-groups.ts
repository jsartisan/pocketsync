import type { Rom, RomRegion } from '@/types/rom';
import { ROM_REGIONS } from '@/types/rom';
import type { PreferredLanguage } from '@/types/settings';

export type DuplicatePreference = {
  region: RomRegion;
  language: PreferredLanguage;
};

/** One game with more than one copy in the library: the copy to keep and the extras. */
export type DuplicateGroup = {
  key: string;
  title: string;
  keep: Rom;
  extras: Rom[];
};

/** Tags that mark a worse copy than a clean retail dump, heaviest first. */
const FLAW_PENALTIES: [RegExp, number][] = [
  [/^\[(b|o)\d*\]$/i, 100],
  [/^\((beta|proto|prototype|demo|sample|preview|pirate|unl|hack)( \d+)?\)$/i, 10],
  [/^\[(h|p|t)\d*[a-z]*\]$/i, 10],
  [/^\[(a|f)\d*\]$/i, 1],
];

/** Tags that tell discs or sides of one game apart, so they never count as copies of each other. */
const PART_TAG = /^\((disc|disk|side|cd) [^)]+\)$/i;

const REGION_LANGUAGES: Partial<Record<RomRegion, string>> = {
  USA: 'En',
  Canada: 'En',
  Australia: 'En',
  Japan: 'Ja',
  Korea: 'Ko',
  China: 'Zh',
  Brazil: 'Pt',
};

const TRANSLATION_LANGUAGES: Record<string, string> = {
  eng: 'En',
  en: 'En',
  fre: 'Fr',
  fr: 'Fr',
  ger: 'De',
  de: 'De',
  spa: 'Es',
  es: 'Es',
  ita: 'It',
  it: 'It',
  por: 'Pt',
  pt: 'Pt',
  'pt-br': 'Pt',
  br: 'Pt',
};

const LANGUAGE_CODE = /^[A-Z][a-z](-[A-Z][a-z]+)?$/;

type Copy = {
  rom: Rom;
  key: string;
  title: string;
  flaws: number;
  languages: Set<string>;
  revision: number;
  goodDump: boolean;
};

function tagsOf(name: string): string[] {
  return name.match(/\([^)]*\)|\[[^\]]*\]/g) ?? [];
}

function stem(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '');
}

/** "Legend of Zelda, The - A Link to the Past" and "The Legend of Zelda: A Link to the Past" match. */
function titleKey(title: string): string {
  return title
    .replace(/^(.*?), (the|a|an)\b(.*)$/i, '$2 $1$3')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function revisionOf(tag: string): number | null {
  const rev = /^\(rev ?([0-9a-z.]+)\)$/i.exec(tag)?.[1];
  if (rev !== undefined) {
    const number = Number(rev);
    return Number.isNaN(number) ? rev.toLowerCase().charCodeAt(0) - 96 : number;
  }
  const version = /^\(v ?(\d+(?:\.\d+)?)[a-z]?\)$/i.exec(tag)?.[1];
  return version === undefined ? null : Number(version);
}

function languagesOf(tags: string[], region: Rom['region']): Set<string> {
  const languages = new Set<string>();
  for (const tag of tags) {
    const translation = /^\[t[+-]?([a-z-]+)/i.exec(tag)?.[1]?.toLowerCase();
    if (translation && TRANSLATION_LANGUAGES[translation]) {
      return new Set([TRANSLATION_LANGUAGES[translation]]);
    }
    if (!tag.startsWith('(')) continue;
    const codes = tag
      .slice(1, -1)
      .split(/[,+]/)
      .map((code) => code.trim());
    if (!codes.every((code) => LANGUAGE_CODE.test(code))) continue;
    for (const code of codes) languages.add(code.slice(0, 2));
  }
  if (languages.size > 0) return languages;
  const inferred = region === 'Unknown' ? undefined : REGION_LANGUAGES[region];
  if (inferred) languages.add(inferred);
  return languages;
}

function copyOf(rom: Rom): Copy {
  const name = stem(rom.filename || rom.romFilename);
  const tags = tagsOf(name);
  const title = name
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = tags.filter((tag) => PART_TAG.test(tag)).map((tag) => tag.toLowerCase());
  let flaws = 0;
  let revision = 0;
  for (const tag of tags) {
    for (const [pattern, penalty] of FLAW_PENALTIES) {
      if (pattern.test(tag)) flaws += penalty;
    }
    revision = Math.max(revision, revisionOf(tag) ?? 0);
  }
  return {
    rom,
    key: [rom.system, titleKey(title), ...parts].join('\u0000'),
    title: title || name,
    flaws,
    languages: languagesOf(tags, rom.region),
    revision,
    goodDump: tags.includes('[!]'),
  };
}

function regionOrder(preferred: RomRegion): (Rom['region'] | 'Unknown')[] {
  const fallback: RomRegion[] = ['World', 'USA', 'Europe', 'Japan'];
  const rest = ROM_REGIONS.filter((region) => region !== preferred && !fallback.includes(region));
  return [preferred, ...fallback.filter((region) => region !== preferred), ...rest, 'Unknown'];
}

/** Negative when `a` is the better copy to keep. */
function compareCopies(a: Copy, b: Copy, preference: DuplicatePreference, regions: string[]) {
  const speaks = (copy: Copy) =>
    preference.language === 'any' || copy.languages.has(preference.language) ? 0 : 1;
  return (
    a.flaws - b.flaws ||
    speaks(a) - speaks(b) ||
    regions.indexOf(a.rom.region) - regions.indexOf(b.rom.region) ||
    b.revision - a.revision ||
    Number(b.goodDump) - Number(a.goodDump) ||
    Number(b.rom.verified) - Number(a.rom.verified) ||
    a.rom.filename.localeCompare(b.rom.filename)
  );
}

/**
 * Groups region copies, revisions and alternate dumps of one game on one system, and picks the
 * copy to keep by region and language. `keepOverrides` maps a group key to the ROM id the user
 * chose to keep instead.
 */
export function findDuplicateGroups(
  roms: readonly Rom[],
  preference: DuplicatePreference,
  keepOverrides: Readonly<Record<string, string>> = {}
): DuplicateGroup[] {
  const byKey = new Map<string, Copy[]>();
  for (const rom of roms) {
    const copy = copyOf(rom);
    const copies = byKey.get(copy.key);
    if (copies) copies.push(copy);
    else byKey.set(copy.key, [copy]);
  }
  const regions = regionOrder(preference.region);
  const groups: DuplicateGroup[] = [];
  for (const [key, copies] of byKey) {
    if (copies.length < 2) continue;
    copies.sort((a, b) => compareCopies(a, b, preference, regions));
    const chosen = copies.find((copy) => copy.rom.id === keepOverrides[key]) ?? copies[0];
    groups.push({
      key,
      title: chosen.title,
      keep: chosen.rom,
      extras: copies.filter((copy) => copy !== chosen).map((copy) => copy.rom),
    });
  }
  return groups.sort(
    (a, b) => a.keep.system.localeCompare(b.keep.system) || a.title.localeCompare(b.title)
  );
}
