import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { wrapTextChildren } from '../utils';

describe('wrapTextChildren', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gives element children keys, so a list of them renders without a key warning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<>{wrapTextChildren(<span>icon and label</span>)}</>);

    expect(
      error.mock.calls.some((call) => String(call[0]).includes('unique "key"')),
    ).toBe(false);
  });

  it('wraps runs of text in spans and keeps elements in order', () => {
    const { container } = render(
      <>{wrapTextChildren(['Hello ', 'there', <b key="b">!</b>])}</>,
    );

    expect(container.innerHTML).toBe(
      '<span class="box-trim">Hello there</span><b>!</b>',
    );
  });
});
