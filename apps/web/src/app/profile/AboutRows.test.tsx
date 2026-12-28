import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AboutRows } from './AboutRows.tsx';

afterEach(cleanup);

describe('AboutRows', () => {
  it('opens the privacy policy and the terms (#643)', () => {
    render(<AboutRows />);

    expect(screen.getByRole('link', { name: /Privacy policy/u }).getAttribute('href')).toBe(
      '/privacy',
    );
    expect(screen.getByRole('link', { name: /Terms/u }).getAttribute('href')).toBe('/terms');
  });
});
