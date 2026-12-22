import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SubPageHeader } from './SubPageHeader.tsx';

afterEach(cleanup);

describe('SubPageHeader', () => {
  it('keeps the main tabs for wide screens, with a back link and the title (#559)', () => {
    render(
      <SubPageHeader
        user={{ name: 'Mo' }}
        title="Leave league"
        backHref="/leagues"
        backLabel="Back to Your leagues"
        active="leagues"
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const leagues = [...nav.querySelectorAll('a')].find((link) => link.textContent === 'Leagues');
    expect(leagues?.getAttribute('aria-current')).toBe('page');
    // One title for phones (the back header) and one for wide screens; CSS shows one of them.
    expect(screen.getAllByRole('heading', { level: 1, name: 'Leave league' })).toHaveLength(2);
    const back = screen
      .getAllByRole('link', { name: /Back to Your leagues/ })
      .map((link) => link.getAttribute('href'));
    expect(back).toContain('/leagues');
  });
});
