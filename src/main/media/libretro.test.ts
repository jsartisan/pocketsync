import { describe, expect, it } from 'vitest';

import type { Rom } from '@/types/rom';

import { buildThumbnailIndex, matchThumbnail, thumbnailName, thumbnailUrl } from './libretro';

const rom = (filename: string, displayName: string, region: Rom['region'] = 'Unknown') => ({
  filename,
  romFilename: filename,
  displayName,
  region,
});

const index = buildThumbnailIndex([
  'Legend of Zelda, The - A Link to the Past (USA)',
  'Legend of Zelda, The - Kamigami no Triforce (Japan)',
  'Super Mario World (USA)',
  'Super Mario World (Europe) (Rev 1)',
  'Super Mario World (Japan) (Beta)',
  'Pokemon - Red Version (USA, Europe) (SGB Enhanced)',
  'Mario _ Luigi - Superstar Saga (USA)',
]);

describe('matchThumbnail', () => {
  it('uses the exact No-Intro name when the ROM file has it', () => {
    expect(matchThumbnail(index, rom('Super Mario World (Europe) (Rev 1).sfc', 'x'))).toBe(
      'Super Mario World (Europe) (Rev 1)'
    );
  });

  it('matches a renamed file by title and prefers the ROM region', () => {
    expect(matchThumbnail(index, rom('super mario world.zip', 'Super Mario World', 'Europe'))).toBe(
      'Super Mario World (Europe) (Rev 1)'
    );
  });

  it('prefers USA, then World, and skips betas when the region is unknown', () => {
    expect(matchThumbnail(index, rom('smw.sfc', 'Super Mario World'))).toBe(
      'Super Mario World (USA)'
    );
  });

  it('matches a leading "The" against libretro\'s trailing ", The"', () => {
    expect(
      matchThumbnail(index, rom('The Legend of Zelda - A Link to the Past.sfc', 'x', 'USA'))
    ).toBe('Legend of Zelda, The - A Link to the Past (USA)');
  });

  it('matches names with characters libretro replaces', () => {
    expect(matchThumbnail(index, rom('a.gba', 'Mario & Luigi - Superstar Saga'))).toBe(
      'Mario _ Luigi - Superstar Saga (USA)'
    );
  });

  it('returns null when no title matches', () => {
    expect(matchThumbnail(index, rom('Unknown Homebrew.gb', 'Unknown Homebrew'))).toBeNull();
  });
});

describe('thumbnail names and URLs', () => {
  it('replaces the characters libretro forbids', () => {
    expect(thumbnailName('Q*bert: "Arcade" <1/2>?')).toBe('Q_bert_ _Arcade_ _1_2__');
  });

  it('points at the playlist repo with spaces as underscores', () => {
    expect(thumbnailUrl('Nintendo - Game Boy', 'titlescreens', 'Tetris (World)')).toBe(
      'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Game_Boy/master/Named_Titles/Tetris%20(World).png'
    );
  });
});
