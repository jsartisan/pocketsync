import { describe, expect, it } from 'vitest';

import { getHashRow } from './hash-row';

describe('getHashRow', () => {
  it('prefers the RetroAchievements hash', () => {
    expect(getHashRow({ ramd5: 'ra', md5: 'file' })).toEqual({ label: 'Hash', hash: 'ra' });
  });

  it('shows the MD5, or the fingerprint of a disc image imported from samples', () => {
    expect(getHashRow({ ramd5: null, md5: 'abc' })).toEqual({ label: 'MD5', hash: 'abc' });
    expect(getHashRow({ ramd5: null, md5: 'sampled:abc' })).toEqual({
      label: 'Fingerprint',
      hash: 'abc',
    });
  });
});
