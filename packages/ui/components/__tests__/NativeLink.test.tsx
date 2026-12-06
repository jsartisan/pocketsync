import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { NativeLink } from '../NativeLink';

describe('NativeLink', () => {
  it('uses the variant for classes without rendering it as an attribute', () => {
    render(
      <NativeLink
        href="/studio/sign-in"
        variant="transparent"
        className="px-2"
        aria-label="Sign in"
      >
        Sign in
      </NativeLink>,
    );

    const link = screen.getByRole('link', { name: 'Sign in' });

    expect(link).not.toHaveAttribute('variant');
    expect(link).toHaveAttribute('href', '/studio/sign-in');
    expect(link).toHaveClass('no-underline', 'hover:opacity-80', 'px-2');
  });
});
