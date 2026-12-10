import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ResultsCard } from './ResultsCard.tsx';

import type { ResultsCardProps } from './ResultsCard.tsx';

const base: ResultsCardProps = {
  home: { name: 'Arsenal', colour: '#db0007' },
  away: { name: 'Chelsea', colour: '#034694' },
  status: 'final',
  score: { home: 2, away: 1 },
  split: { home: 7, away: 3 },
};

describe('ResultsCard', () => {
  it('shows the full-time score and how the pool split', () => {
    render(<ResultsCard {...base} />);
    expect(screen.getByText('2 – 1')).toBeTruthy();
    expect(screen.getByText('FT')).toBeTruthy();
    expect(screen.getByText('7 backed Arsenal, 3 Chelsea')).toBeTruthy();
  });

  it('marks your pick right or wrong in words, not just colour', () => {
    const { rerender } = render(<ResultsCard {...base} yourPick="home" outcome="right" />);
    expect(screen.getByText(/You: Arsenal/).textContent).toBe('You: Arsenal, right');
    rerender(<ResultsCard {...base} yourPick="away" outcome="wrong" />);
    expect(screen.getByText(/You: Chelsea/).textContent).toBe('You: Chelsea, wrong');
  });

  it('says when you did not pick', () => {
    render(<ResultsCard {...base} yourPick={null} outcome="wrong" />);
    expect(screen.getByText(/You: no pick/).className).toMatch(/wrong/);
  });

  it('shows the live minute and no verdict while playing', () => {
    render(<ResultsCard {...base} status="live" minute="67'" yourPick="home" />);
    expect(screen.getByText("Live 67'")).toBeTruthy();
    expect(screen.getByText('You: Arsenal').className).not.toMatch(/right|wrong/);
  });

  it('keeps picks sealed before kickoff, even if a split is passed', () => {
    render(
      <ResultsCard
        {...base}
        status="sealed"
        kickoff={{ time: '15:00', date: 'Sat 13 Dec' }}
        yourPick="home"
      />,
    );
    expect(screen.getByText('15:00')).toBeTruthy();
    expect(screen.getByText('Sat 13 Dec')).toBeTruthy();
    expect(screen.getByText('Picks sealed until kickoff')).toBeTruthy();
    expect(screen.queryByText(/backed/)).toBeNull();
    expect(screen.queryByText(/You:/)).toBeNull();
  });

  it('explains a corrected result', () => {
    render(<ResultsCard {...base} status="corrected" correction="Feed showed 1–1." />);
    expect(screen.getByText('Corrected')).toBeTruthy();
    expect(screen.getByText('Feed showed 1–1.')).toBeTruthy();
    expect(screen.getByText('FT')).toBeTruthy();
  });

  it('counts draws in the split sentence and says when nobody picked', () => {
    const { rerender } = render(<ResultsCard {...base} split={{ home: 4, draw: 3, away: 3 }} />);
    expect(screen.getByText('4 backed Arsenal, 3 a draw, 3 Chelsea')).toBeTruthy();
    rerender(<ResultsCard {...base} split={{ home: 0, away: 0 }} />);
    expect(screen.getByText('No picks')).toBeTruthy();
  });

  it('shows the kickoff and the picks for a match that hasn’t started after the deadline', () => {
    render(
      <ResultsCard
        {...base}
        status="upcoming"
        score={undefined}
        kickoff={{ time: '16:30', date: 'Sun 14 Dec' }}
        yourPick="home"
      />,
    );
    expect(screen.getByText('16:30')).toBeTruthy();
    expect(screen.getByText('Sun 14 Dec')).toBeTruthy();
    expect(screen.getByText('7 backed Arsenal, 3 Chelsea')).toBeTruthy();
    expect(screen.getByText('You: Arsenal')).toBeTruthy();
    expect(screen.queryByText('FT')).toBeNull();
  });
});
