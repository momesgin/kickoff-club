import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PickList } from './PickList.tsx';

/** What a screen reader reads: the text without the parts hidden from it (initials). */
const spoken = (element: Element) => {
  const copy = element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent;
};
const rows = () => screen.getAllByRole('listitem').map(spoken);

describe('PickList', () => {
  it('shows each score with its points, in the given order, with "You" for you', () => {
    render(
      <PickList
        label="Picks in Arsenal 2–1 Everton"
        rows={[
          {
            id: 'm',
            name: 'Mo',
            you: true,
            score: { home: 2, away: 1 },
            points: { kind: 'exact', points: 3 },
          },
          {
            id: 's',
            name: 'Sara',
            score: { home: 1, away: 1 },
            points: { kind: 'wrong', points: 0 },
          },
          { id: 'r', name: 'Reza' },
        ]}
      />,
    );
    expect(screen.getByRole('list', { name: 'Picks in Arsenal 2–1 Everton' })).toBeTruthy();
    expect(rows()).toEqual(['You2 – 1+3 exact', 'Sara1 – 10 points', 'RezaNo pick']);
    expect(screen.getAllByRole('listitem')[0]?.className).toMatch(/you/);
    expect(screen.getByText('+3 exact').className).toMatch(/brand/);
  });

  it('shows Home or Away with right or wrong and 1 or 0 in a home or away league', () => {
    render(
      <PickList
        mode="sides"
        label="Picks"
        rows={[
          { id: 'm', name: 'Mo', score: { home: 2, away: 1 }, side: 'home', outcome: 'right' },
          { id: 'h', name: 'Hamid', side: 'away', outcome: 'wrong' },
          { id: 'a', name: 'Ali', side: 'away' },
          { id: 's', name: 'Saeed' },
        ]}
      />,
    );
    expect(rows()).toEqual([
      'Mo2 – 1Home, right1 point',
      'HamidAway, wrong0 points',
      'AliAway',
      'SaeedNo pick',
    ]);
  });

  it('has a button that opens the full list', () => {
    const onSelect = vi.fn();
    render(<PickList label="Picks" rows={[]} more={{ label: 'See all 40 picks', onSelect }} />);
    fireEvent.click(screen.getByRole('button', { name: 'See all 40 picks' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('lists the most picked scores with their share and points', () => {
    render(
      <PickList
        label="Picks"
        rows={[]}
        mostPicked={[
          { score: { home: 2, away: 1 }, share: 31, points: { kind: 'exact', points: 3 } },
          { score: { home: 1, away: 1 }, share: 18 },
        ]}
      />,
    );
    const most = screen.getByRole('region', { name: 'Most picked scores' });
    expect([...most.querySelectorAll('li')].map(spoken)).toEqual(['2 – 131%+3 exact', '1 – 118%']);
  });

  it('shows no most picked part when there is none', () => {
    render(<PickList label="Picks" rows={[]} mostPicked={[]} />);
    expect(screen.queryByRole('region', { name: 'Most picked scores' })).toBeNull();
  });
});
