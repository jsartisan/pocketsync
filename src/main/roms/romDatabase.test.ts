import { describe, expect, it, vi } from 'vitest';

const { findByFilePath } = vi.hoisted(() => ({ findByFilePath: vi.fn() }));
vi.mock('electron-log/main', () => ({
  default: { scope: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) },
}));
vi.mock('@main/db/queries', () => ({
  roms: { findByFilePath },
  devices: {},
  deviceProfiles: {},
  integrations: {},
}));
vi.mock('./romLookup', () => ({ loadHashDatabase: vi.fn(), lookupRomByHashSync: vi.fn() }));
vi.mock('./romValidation', () => ({ validateRomExists: vi.fn() }));

import { rejectAlreadyImported } from './romDatabase';

describe('rejectAlreadyImported', () => {
  it('rejects a file already in the library at the same path and size as a duplicate', () => {
    findByFilePath.mockReturnValue({ filename: 'Game.xci', size: 100 });

    expect(() => rejectAlreadyImported('/roms/switch/Game.xci', 100)).toThrow(
      'already exists (duplicate of "Game.xci")'
    );
  });

  it('lets a new file or a changed file through to be hashed', () => {
    findByFilePath.mockReturnValue(null);
    expect(() => rejectAlreadyImported('/roms/switch/New.xci', 100)).not.toThrow();

    findByFilePath.mockReturnValue({ filename: 'Game.xci', size: 100 });
    expect(() => rejectAlreadyImported('/roms/switch/Game.xci', 120)).not.toThrow();
  });
});
