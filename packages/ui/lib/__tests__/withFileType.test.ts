import { describe, expect, it } from 'vitest';

import { withFileType } from '../withFileType';

describe('withFileType', () => {
  it('types an untyped HEIC or HEIF photo from its extension', () => {
    const heic = withFileType(new File(['x'], 'IMG_0042.HEIC'));
    const heif = withFileType(new File(['x'], 'photo.heif'));

    expect(heic.type).toBe('image/heic');
    expect(heic.name).toBe('IMG_0042.HEIC');
    expect(heic.size).toBe(1);
    expect(heif.type).toBe('image/heif');
  });

  it('keeps the folder path of a HEIC photo picked from a directory', () => {
    const picked = new File(['x'], 'IMG_0042.heic');
    Object.defineProperty(picked, 'webkitRelativePath', {
      value: 'batch/sneaker-red/IMG_0042.heic',
    });

    const typed = withFileType(picked);

    expect(typed.type).toBe('image/heic');
    expect(typed.webkitRelativePath).toBe('batch/sneaker-red/IMG_0042.heic');
  });

  it('keeps a type the browser already gave', () => {
    const file = new File(['x'], 'photo.heic', { type: 'image/jpeg' });

    expect(withFileType(file)).toBe(file);
  });

  it('leaves an untyped file with another extension alone', () => {
    const file = new File(['x'], 'notes.xyz');

    expect(withFileType(file)).toBe(file);
  });
});
