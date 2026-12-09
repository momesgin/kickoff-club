import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BRAND_NAME, Logo } from './Logo.tsx';

describe('Logo', () => {
  it('is announced as "Kickoff Club" when shown as a mark only', () => {
    render(<Logo />);
    expect(screen.getByRole('img', { name: BRAND_NAME })).toBeTruthy();
  });

  it('shows the wordmark as text and hides the mark from screen readers', () => {
    const { container } = render(<Logo wordmark />);
    expect(screen.getByText(BRAND_NAME)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('applies the tone and size classes', () => {
    const { container } = render(<Logo tone="mono" size="lg" />);
    const classes = container.firstElementChild?.getAttribute('class') ?? '';
    expect(classes).toContain('mono');
    expect(classes).toContain('lg');
  });

  it('draws the K and the check as separate shapes so the check can take the brand colour', () => {
    const { container } = render(<Logo />);
    expect(container.querySelectorAll('path')).toHaveLength(3);
  });
});
