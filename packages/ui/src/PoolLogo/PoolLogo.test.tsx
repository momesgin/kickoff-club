import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PoolLogo } from './PoolLogo.tsx';

describe('PoolLogo', () => {
  it('shows a trophy when the admin has not uploaded a picture', () => {
    const { container } = render(<PoolLogo fallback="premier-league" />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('shows a star on the Champions League colour for a Champions League pool', () => {
    const { container } = render(<PoolLogo fallback="champions-league" />);
    const trophy = render(<PoolLogo fallback="premier-league" />).container;
    const star = container.querySelector('path')?.getAttribute('d');
    expect(star).toBeTruthy();
    expect(star).not.toBe(trophy.querySelector('path')?.getAttribute('d'));
    expect(container.querySelector('path')?.getAttribute('fill')).toBe('currentColor');
  });

  it('shows the uploaded picture in place of the trophy', () => {
    const { container } = render(<PoolLogo src="/pools/p1/logo?v=1" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/pools/p1/logo?v=1');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('is hidden from screen readers, since the pool name is next to it', () => {
    const { container } = render(<PoolLogo />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
