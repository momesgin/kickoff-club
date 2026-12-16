import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PoolLogo } from './PoolLogo.tsx';

describe('PoolLogo', () => {
  it('shows a trophy when the admin has not uploaded a picture', () => {
    const { container } = render(<PoolLogo fallback="premier-league" />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('shows the uploaded picture in place of the trophy', () => {
    const { container } = render(<PoolLogo src="/leagues/p1/logo?v=1" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/leagues/p1/logo?v=1');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('is hidden from screen readers, since the league name is next to it', () => {
    const { container } = render(<PoolLogo />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
