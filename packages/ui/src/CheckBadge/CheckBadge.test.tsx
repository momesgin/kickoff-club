import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CheckBadge } from './CheckBadge.tsx';

describe('CheckBadge', () => {
  it('is decorative without a label', () => {
    const { container } = render(<CheckBadge />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('is announced by its label', () => {
    render(<CheckBadge label="Your pick" />);
    expect(screen.getByRole('img', { name: 'Your pick' })).toBeTruthy();
  });
});
