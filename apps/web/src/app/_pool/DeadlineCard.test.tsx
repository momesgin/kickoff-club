import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DeadlineCard } from './DeadlineCard.tsx';

afterEach(cleanup);

describe('DeadlineCard', () => {
  it('shows when picks lock and the time left', () => {
    render(
      <DeadlineCard
        label="Matchweek 17"
        meta="Picks lock Sat 26 Dec, 12:30"
        timeLeft="1d 16h left"
      />,
    );
    const card = screen.getByRole('region', { name: 'Matchweek 17' });
    expect(card.textContent).toBe('Picks lock Sat 26 Dec, 12:301d 16h left');
  });

  it('adds the last line only when there is one', () => {
    const { container, rerender } = render(
      <DeadlineCard label="Matchweek 17" meta="Picks lock" timeLeft="2h left" />,
    );
    expect(container.querySelectorAll('p')).toHaveLength(2);
    rerender(
      <DeadlineCard label="Matchweek 17" meta="Picks lock" timeLeft="2h left" line="8 of 10 in" />,
    );
    expect(screen.getByText('8 of 10 in')).toBeDefined();
  });
});
