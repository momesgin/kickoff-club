import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Loading from './loading.tsx';

describe('Loading', () => {
  it('says "Loading" once to screen readers', () => {
    render(<Loading />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('Loading…');
  });

  it('keeps a stand-in for the top bar, so the header does not disappear between pages', () => {
    const { container } = render(<Loading />);
    const first = container.firstElementChild?.firstElementChild;
    expect(first?.getAttribute('aria-hidden')).toBe('true');
    expect(first?.className).toMatch(/loadingBar/);
  });
});
