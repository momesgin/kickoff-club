import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ResultsCard } from './ResultsCard.tsx';

import type { ResultsCardProps } from './ResultsCard.tsx';

const base: ResultsCardProps = {
  home: { name: 'Arsenal', colour: '#db0007' },
  away: { name: 'Chelsea', colour: '#034694' },
  status: 'final',
  score: { home: 2, away: 1 },
  split: { home: 7, away: 3 },
};

/** The element that carries the pick mark for a team name or the score. */
const markOf = (text: string) => screen.getByText(text).parentElement;

describe('ResultsCard', () => {
  it('shows the full-time score and reads the split to screen readers only', () => {
    render(<ResultsCard {...base} />);
    expect(screen.getByText('2 – 1')).toBeTruthy();
    expect(screen.getByText('FT')).toBeTruthy();
    expect(screen.getByRole('img', { name: '7 backed Arsenal, 3 Chelsea' })).toBeTruthy();
    expect(screen.queryByText('7 backed Arsenal, 3 Chelsea')).toBeNull();
  });

  it('moves the kit colours behind the card only while the match is live', () => {
    const { container, rerender } = render(<ResultsCard {...base} />);
    const card = () => container.querySelector<HTMLElement>('article');
    const delay = () => card()?.style.getPropertyValue('--live-glow-delay');
    for (const status of ['sealed', 'upcoming', 'final', 'corrected'] as const) {
      rerender(<ResultsCard {...base} status={status} />);
      expect(card()?.className).not.toMatch(/kitGlowLive/);
      expect(delay()).toBe('');
    }
    rerender(<ResultsCard {...base} status="live" />);
    expect(card()?.className).toMatch(/kitGlowLive/);
    expect(delay()).toMatch(/^-\d+s$/);
  });

  it('shows each uploaded logo big and faded behind its side, and none for a shirt (#552)', () => {
    const { container, rerender } = render(<ResultsCard {...base} />);
    expect(container.querySelectorAll('[aria-hidden="true"] > img')).toHaveLength(0);
    rerender(
      <ResultsCard
        {...base}
        home={{ ...base.home, logo: '/logos/arsenal.png' }}
        away={{ ...base.away, logo: '/logos/chelsea.png' }}
      />,
    );
    const faded = [...container.querySelectorAll('[aria-hidden="true"] > img')];
    expect(faded.map((img) => img.getAttribute('src'))).toEqual([
      '/logos/arsenal.png',
      '/logos/chelsea.png',
    ]);
  });

  it('gives a team with a logo a weaker glow than one with a shirt, also while live', () => {
    const home = { ...base.home, logo: '/logos/arsenal.png' };
    const { container, rerender } = render(<ResultsCard {...base} home={home} />);
    const style = (name: string) =>
      container.querySelector<HTMLElement>('article')?.style.getPropertyValue(name);
    expect(style('--kit-glow-home-light')).toBe('#db0007');
    expect(style('--glow-home-opacity')).toBe('var(--opacity-kit-glow-logo)');
    expect(style('--glow-away-opacity')).toBe('');
    rerender(<ResultsCard {...base} home={home} status="live" />);
    expect(style('--kit-glow-home-light')).toMatch(/^#db0007/);
    expect(style('--glow-home-opacity')).toBe('var(--opacity-live-glow-logo)');
    expect(style('--glow-away-opacity')).toBe('');
  });

  it('shows the score you typed and what it earned (#469)', () => {
    const { rerender } = render(
      <ResultsCard
        {...base}
        yourScore={{ home: 2, away: 1 }}
        scorePoints={{ kind: 'exact', points: 3 }}
      />,
    );
    expect(screen.getByText('Your score').parentElement?.textContent).toBe(
      'Your score2 – 1+3 exact',
    );

    rerender(
      <ResultsCard
        {...base}
        yourScore={{ home: 1, away: 1 }}
        scorePoints={{ kind: 'wrong', points: 0 }}
      />,
    );
    expect(screen.getByText('Your score').parentElement?.textContent).toBe(
      'Your score1 – 10 points',
    );

    rerender(<ResultsCard {...base} yourScore={null} />);
    expect(screen.getByText('None')).toBeTruthy();
  });

  it('marks your team right or wrong with an icon and words, not just colour', () => {
    const { rerender } = render(<ResultsCard {...base} yourPick="home" outcome="right" />);
    expect(markOf('Arsenal')?.className).toMatch(/picked.*right/);
    expect(markOf('Arsenal')?.textContent).toBe('Arsenal, your pick, right');
    expect(markOf('Arsenal')?.querySelector('svg')).toBeTruthy();
    expect(markOf('Chelsea')?.className).not.toMatch(/picked/);

    rerender(<ResultsCard {...base} yourPick="away" outcome="wrong" />);
    expect(markOf('Chelsea')?.className).toMatch(/picked.*wrong/);
    expect(markOf('Chelsea')?.textContent).toBe('Chelsea, your pick, wrong');
    expect(markOf('Arsenal')?.className).not.toMatch(/picked/);
  });

  it('marks the score when you picked a draw', () => {
    render(<ResultsCard {...base} score={{ home: 1, away: 1 }} yourPick="draw" outcome="right" />);
    expect(markOf('1 – 1')?.className).toMatch(/picked.*right/);
    expect(markOf('1 – 1')?.textContent).toBe('1 – 1, your pick, right');
  });

  it('colours nothing when you did not pick', () => {
    const { container } = render(<ResultsCard {...base} yourPick={null} outcome="wrong" />);
    expect(container.querySelector('[class*="picked"]')).toBeNull();
    expect(screen.getByText('You didn’t pick')).toBeTruthy();
  });

  it('shows the live minute and no verdict while playing', () => {
    render(<ResultsCard {...base} status="live" minute="67'" yourPick="home" />);
    expect(screen.getByText("Live 67'")).toBeTruthy();
    expect(markOf('Arsenal')?.className).toMatch(/picked/);
    expect(markOf('Arsenal')?.className).not.toMatch(/right|wrong/);
    expect(markOf('Arsenal')?.textContent).toBe('Arsenal, your pick');
    expect(markOf('Arsenal')?.querySelector('svg')).toBeNull();
  });

  it('keeps picks sealed before kickoff, even if a split and a pick are passed', () => {
    const { container } = render(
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
    expect(screen.queryByRole('img', { name: /backed/ })).toBeNull();
    expect(container.querySelector('[class*="picked"]')).toBeNull();
  });

  it('leaves out the sealed note where the page says it once', () => {
    render(<ResultsCard {...base} status="sealed" sealedNote={false} yourPick="home" />);
    expect(screen.queryByText('Picks sealed until kickoff')).toBeNull();
    expect(screen.queryByText(/your pick/)).toBeNull();
  });

  it('explains a corrected result', () => {
    render(<ResultsCard {...base} status="corrected" correction="Feed showed 1–1." />);
    expect(screen.getByText('Corrected')).toBeTruthy();
    expect(screen.getByText('Feed showed 1–1.')).toBeTruthy();
    expect(screen.getByText('FT')).toBeTruthy();
  });

  it('counts draws in the split label and says when nobody picked', () => {
    const { rerender } = render(<ResultsCard {...base} split={{ home: 4, draw: 3, away: 3 }} />);
    expect(screen.getByRole('img', { name: '4 backed Arsenal, 3 a draw, 3 Chelsea' })).toBeTruthy();
    rerender(<ResultsCard {...base} split={{ home: 0, away: 0 }} />);
    expect(screen.getByRole('img', { name: 'No picks' })).toBeTruthy();
  });

  it('shows the kickoff and your pick for a match that hasn’t started after the deadline', () => {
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
    expect(markOf('Arsenal')?.className).toMatch(/picked/);
    expect(screen.queryByText('FT')).toBeNull();
  });

  it('gives only a live card logos that can wave, with the still logo until they do', () => {
    const logos = {
      home: { ...base.home, logo: '/logos/arsenal.png' },
      away: { ...base.away, logo: '/logos/chelsea.png' },
    };
    const { container, rerender } = render(<ResultsCard {...base} {...logos} />);
    expect(container.querySelectorAll('canvas')).toHaveLength(0);
    rerender(<ResultsCard {...base} {...logos} status="live" />);
    expect(container.querySelectorAll('canvas')).toHaveLength(2);
    const still = [...container.querySelectorAll('[aria-hidden="true"] > img')];
    expect(still).toHaveLength(2);
    for (const image of still) expect(image.className).not.toMatch(/hiddenLogo/);
  });

  it('is a button that opens the picks only when given onSelect', () => {
    const onSelect = vi.fn();
    const { rerender } = render(<ResultsCard {...base} />);
    expect(screen.queryByRole('button')).toBeNull();

    rerender(<ResultsCard {...base} onSelect={onSelect} selectLabel="See who picked what" />);
    const button = screen.getByRole('button', { name: 'See who picked what' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('puts its children at the bottom once picks are open, and not while sealed', () => {
    const { rerender } = render(
      <ResultsCard {...base} status="final" score={{ home: 2, away: 1 }}>
        <p>Everyone’s picks</p>
      </ResultsCard>,
    );
    expect(screen.getByText('Everyone’s picks')).toBeTruthy();
    rerender(
      <ResultsCard {...base} status="sealed">
        <p>Everyone’s picks</p>
      </ResultsCard>,
    );
    expect(screen.queryByText('Everyone’s picks')).toBeNull();
  });
});
