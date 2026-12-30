import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PickDuel } from './PickDuel.tsx';

const teams = {
  home: { name: 'Arsenal', colour: '#e30613' },
  away: { name: 'Chelsea', colour: '#034694' },
};

describe('PickDuel', () => {
  it('reads as the match, then each player’s pick and points', () => {
    render(
      <PickDuel
        {...teams}
        centre="2 – 1"
        yours={{ text: '2 – 1', points: { kind: 'exact', points: 3 } }}
        theirs={{ text: '1 – 0', points: { kind: 'result', points: 1 } }}
        theirName="Ali"
      />,
    );
    expect(screen.getByRole('article').textContent).toContain('Arsenal 2 – 1 Chelsea');
    expect(screen.getAllByRole('paragraph').map((pick) => pick.textContent)).toEqual([
      'You 2 – 1 +3 points',
      'Ali 1 – 0 +1 point',
    ]);
  });

  it('shows no points before full time, and says when someone didn’t pick', () => {
    render(
      <PickDuel
        {...teams}
        centre="1 – 0"
        note={{ text: "Live 67'", live: true }}
        yours={{ text: null }}
        theirs={{ text: 'Home' }}
        theirName="Ali"
      />,
    );
    expect(screen.getByText("Live 67'")).toBeTruthy();
    expect(screen.getByText('No pick')).toBeTruthy();
    expect(screen.queryByText(/point/u)).toBeNull();
  });

  it('gives a team with a logo a weaker kit glow than one with the default shirt', () => {
    render(
      <PickDuel
        {...teams}
        home={{ ...teams.home, logo: '/logos/arsenal.png' }}
        centre="2 – 1"
        yours={{ text: 'Home' }}
        theirs={{ text: 'Away' }}
        theirName="Ali"
      />,
    );
    const { style } = screen.getByRole('article');
    expect(style.getPropertyValue('--kit-glow-home-light')).toBe('#e30613');
    expect(style.getPropertyValue('--glow-home-opacity')).toBe('var(--opacity-kit-glow-logo)');
    expect(style.getPropertyValue('--glow-away-opacity')).toBe('');
  });

  it('shows a wrong pick as 0', () => {
    render(
      <PickDuel
        {...teams}
        centre="2 – 1"
        yours={{ text: 'Away', points: { kind: 'wrong', points: 0 } }}
        theirs={{ text: null }}
        theirName="Ali"
      />,
    );
    expect(screen.getAllByRole('paragraph')[0]?.textContent).toBe('You Away 0 points');
  });
});
