import { describe, expect, it } from 'vitest';

import type { PortStatus } from '@/types/app';

import { filterPorts } from './filter-ports';

const port = (name: string, platform: string): PortStatus => ({
  id: name,
  name,
  platform,
  kind: null,
  description: '',
  cover: null,
  url: 'https://github.com/a/b',
  installed: false,
  needs: null,
  libraryGames: [],
  installHere: true,
  supported: true,
});

describe('filterPorts', () => {
  const ports = [port("Majora's Mask", 'Nintendo 64'), port('Cyberpunk 2077', 'pc')];

  it('matches every word against the name and platform, ignoring case', () => {
    expect(filterPorts(ports, 'mask 64').map((entry) => entry.id)).toEqual(["Majora's Mask"]);
    expect(filterPorts(ports, 'PC').map((entry) => entry.id)).toEqual(['Cyberpunk 2077']);
    expect(filterPorts(ports, 'mask pc')).toEqual([]);
  });

  it('keeps every port for an empty query', () => {
    expect(filterPorts(ports, '  ')).toHaveLength(2);
  });
});
