import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadBlob } from '../downloadFile';

const createObjectURL = vi.fn(() => 'blob:http://localhost/abc');
const revokeObjectURL = vi.fn();
let clicked: { href: string; download: string }[];

beforeEach(() => {
  vi.useFakeTimers();
  clicked = [];
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push({ href: this.href, download: this.download });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
});

describe('downloadBlob', () => {
  it('clicks an anchor that downloads the blob under the filename, then removes it', () => {
    const blob = new Blob(['zip'], { type: 'application/zip' });
    downloadBlob(blob, 'batch.zip');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toEqual([
      { href: 'blob:http://localhost/abc', download: 'batch.zip' },
    ]);
    expect(document.querySelector('a')).toBeNull();
  });

  it('keeps the object URL alive past the click, then releases it', () => {
    downloadBlob(new Blob(['x']), 'x.png');

    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/abc');
  });
});
