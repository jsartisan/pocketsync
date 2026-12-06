import { IconKey } from '@tabler/icons-react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { Icon } from '../Icon';
import { IconBadge } from '../IconBadge';

describe('IconBadge', () => {
  it('renders the default compact icon container and merges classes', () => {
    render(
      <IconBadge className="mt-0.5" data-testid="icon-badge">
        <Icon icon={IconKey} size="sm" />
      </IconBadge>,
    );

    const badge = screen.getByTestId('icon-badge');

    expect(badge).toHaveClass(
      'bg-muted',
      'text-foreground',
      'mt-0.5',
      'flex',
      'size-9',
      'rounded-lg',
    );
    expect(badge.querySelector('svg')).toHaveClass('size-4.5');
  });

  it.each([
    ['subtle', 'bg-muted', 'text-foreground'],
    ['primary', 'bg-primary', 'text-primary-foreground'],
    ['info', 'bg-info/20', 'text-foreground'],
    ['warning', 'bg-warning/20', 'text-foreground'],
    ['outline', 'border-overlay', 'text-foreground'],
  ] as const)('applies the %s variant classes', (variant, ...classes) => {
    render(
      <IconBadge variant={variant} data-testid="icon-badge">
        <Icon icon={IconKey} size="sm" />
      </IconBadge>,
    );

    expect(screen.getByTestId('icon-badge')).toHaveClass(...classes);
  });
});
