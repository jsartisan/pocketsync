import { describe, expect, it } from 'vitest';

import type { AppStatus } from '@/types/app';

import { groupApps } from './group-apps';

const app = (overrides: Partial<AppStatus>): AppStatus => ({
  id: 'id',
  name: 'Name',
  kind: 'frontend',
  description: '',
  installed: false,
  source: 'download',
  url: 'https://example.com',
  unlock: null,
  ...overrides,
});

describe('groupApps', () => {
  it('leads with ports the library unlocks and keeps the rest by kind', () => {
    const sections = groupApps([
      app({
        id: 'zelda',
        name: 'Zelda 64',
        kind: 'port',
        unlock: { game: 'MM', libraryGames: [] },
      }),
      app({
        id: 'ship',
        name: 'Ship',
        kind: 'port',
        unlock: { game: 'OoT', libraryGames: ['Ocarina of Time'] },
      }),
      app({ id: 'winlator', name: 'Winlator', kind: 'pc' }),
      app({ id: 'cocoon', name: 'Cocoon', kind: 'frontend' }),
      app({ id: 'beacon', name: 'Beacon', kind: 'frontend' }),
    ]);
    const ids = (section: Parameters<typeof sections.get>[0]) =>
      sections.get(section)?.map((entry) => entry.id);
    expect(ids('unlocked')).toEqual(['ship']);
    expect(ids('locked-port')).toEqual(['zelda']);
    expect(ids('frontend')).toEqual(['beacon', 'cocoon']);
    expect(ids('pc')).toEqual(['winlator']);
    expect(ids('driver')).toBeUndefined();
  });
});
