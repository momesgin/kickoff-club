import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MainHeader } from './MainHeader.tsx';

afterEach(cleanup);

describe('MainHeader', () => {
  it('has the three main tabs and no league to choose', () => {
    render(<MainHeader user={{ name: 'Mo' }} active="results" />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = [...nav.querySelectorAll('a')];
    expect(links.map((link) => link.textContent)).toEqual(['My picks', 'Results', 'Leagues']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/picks',
      '/results',
      '/leagues',
    ]);
    expect(links[1]?.getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
