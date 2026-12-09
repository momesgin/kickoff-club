import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PoolCard } from './PoolCard.tsx';

describe('PoolCard', () => {
  it('reads each stat as a label and value pair', () => {
    render(
      <PoolCard
        name="Sunday"
        meta="12 players"
        stats={[
          { value: '1st', label: 'Your rank' },
          { value: '87', label: 'Points' },
        ]}
      />,
    );
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Your rank',
      'Points',
    ]);
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      '1st',
      '87',
    ]);
  });

  it('links its action and leaves it out when there is nothing to do', () => {
    const { rerender } = render(
      <PoolCard name="Sunday" meta="" action={{ label: 'Finish your picks', href: '/picks' }} />,
    );
    expect(screen.getByRole('link', { name: 'Finish your picks' }).getAttribute('href')).toBe(
      '/picks',
    );
    rerender(<PoolCard name="Sunday" meta="" />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('uses the heading level it is given', () => {
    render(<PoolCard name="Sunday" meta="" headingLevel={3} admin />);
    const card = screen.getByRole('article');
    expect(within(card).getByRole('heading', { level: 3, name: 'Sunday' })).toBeTruthy();
    expect(within(card).getByText('Admin')).toBeTruthy();
  });
});
