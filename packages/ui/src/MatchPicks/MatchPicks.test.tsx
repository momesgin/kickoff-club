import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatchPicks } from './MatchPicks.tsx';

import type { MatchPicksProps } from './MatchPicks.tsx';

const base: MatchPicksProps = {
  home: { name: 'Fulham', colour: '#ffffff' },
  away: { name: 'Brentford', colour: '#e30613' },
  players: [
    { id: '1', name: 'Sara', pick: 'home' },
    { id: '2', name: 'Mo', pick: 'away', you: true },
    { id: '3', name: 'Ali', pick: 'away' },
    { id: '4', name: 'Kaveh', pick: 'draw' },
    { id: '5', name: 'Nima' },
  ],
};

/** What a screen reader reads: the text without the parts hidden from it (initials, "D"). */
const spoken = (element: Element) => {
  const copy = element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent;
};
const headings = () => screen.getAllByRole('heading', { level: 3 }).map(spoken);
const namesIn = (heading: string) => {
  const section = screen
    .getByRole('heading', { name: new RegExp(`^${heading}`) })
    .closest('section');
  return section ? within(section).getAllByRole('listitem').map(spoken) : [];
};

describe('MatchPicks', () => {
  it('groups players by side in match order, with no pick last, before full time', () => {
    render(<MatchPicks {...base} />);
    expect(headings()).toEqual([
      'Fulham, 1 player',
      'Draw, 1 player',
      'Brentford, 2 players',
      'No pick, 1 player',
    ]);
  });

  it('puts the winning side first with a tick, and the others get a cross', () => {
    render(<MatchPicks {...base} winner="away" />);
    expect(headings()).toEqual([
      'Brentford, right, 2 players',
      'Fulham, wrong, 1 player',
      'Draw, wrong, 1 player',
      'No pick, 1 player',
    ]);
    const winner = screen.getByRole('heading', { name: /^Brentford/ });
    expect(winner.className).toMatch(/right/);
    expect(winner.querySelector('svg')).toBeTruthy();
  });

  it('lists you first in your group, tinted, then the others by name', () => {
    render(<MatchPicks {...base} />);
    expect(namesIn('Brentford')).toEqual(['Mo (you)', 'Ali']);
    const you = screen.getByText('Mo').closest('li');
    expect(you?.className).toMatch(/you/);
  });

  it('leaves out sides nobody picked', () => {
    render(<MatchPicks {...base} players={base.players.filter((p) => p.pick !== 'draw')} />);
    expect(screen.queryByRole('heading', { name: /^Draw/ })).toBeNull();
  });
});
