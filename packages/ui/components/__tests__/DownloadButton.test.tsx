import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DownloadButton } from '../DownloadButton';

const url = 'https://example.com/output.png';

describe('DownloadButton', () => {
  it('names an icon-only button Download', () => {
    render(<DownloadButton url={url} />);

    expect(screen.getByRole('button', { name: 'Download' })).toBeVisible();
  });

  it("keeps the caller's aria-label", () => {
    render(<DownloadButton url={url} aria-label="Download image" />);

    expect(
      screen.getByRole('button', { name: 'Download image' }),
    ).toBeVisible();
  });

  it('takes its name from a visible label', () => {
    render(<DownloadButton url={url} label="Save PNG" />);

    expect(screen.getByRole('button', { name: 'Save PNG' })).toBeVisible();
  });

  it('takes its name from children', () => {
    render(<DownloadButton url={url}>Download all 12 outputs</DownloadButton>);

    expect(
      screen.getByRole('button', { name: 'Download all 12 outputs' }),
    ).toBeVisible();
  });
});
