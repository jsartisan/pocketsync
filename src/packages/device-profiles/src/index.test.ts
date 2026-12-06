import { describe, expect, it } from 'vitest';

import { SYSTEM_CODES } from '@/types/system';
import { getAllDeviceProfiles, getDeviceProfile } from './index';

describe('built-in device profiles', () => {
  it('loads every profile file with real dates', () => {
    const ids = getAllDeviceProfiles().map((profile) => profile.id);
    expect(ids.sort()).toEqual(['knulli', 'muos', 'onion-os', 'retroarch', 'steamdeck']);
    expect(getDeviceProfile('onion-os')?.createdAt).toBeInstanceOf(Date);
  });

  it('maps only known systems', () => {
    for (const profile of getAllDeviceProfiles()) {
      for (const system of Object.keys(profile.systemMappings)) {
        expect(SYSTEM_CODES, `${profile.id} maps ${system}`).toContain(system);
      }
    }
  });

  it('gives the Steam Deck a folder for every system', () => {
    const deck = getDeviceProfile('steamdeck');
    expect(Object.keys(deck?.systemMappings ?? {}).sort()).toEqual([...SYSTEM_CODES].sort());
  });
});
