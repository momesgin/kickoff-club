import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MatchRow } from './MatchRow.tsx';

import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';

const teams = {
  home: { name: 'Arsenal', colour: '#db0007' },
  away: { name: 'Everton', colour: '#003399' },
};

// jsdom has no AnimationEvent, so React listens for the prefixed name there.
const endAnimation = (element: Element) =>
  fireEvent(element, new Event('webkitAnimationEnd', { bubbles: true }));

const reducedMotion = (reduce: boolean) => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce, media: query }));
};

const radiosDisabled = () =>
  screen.getAllByRole('radio').every((radio) => radio.matches(':disabled'));

describe('MatchRow', () => {
  it('is just the toggle while open', () => {
    const { container } = render(<MatchRow {...teams} />);
    expect(container.querySelector('p')).toBeNull();
    expect(radiosDisabled()).toBe(false);
    expect(screen.getByRole('group').getAttribute('aria-describedby')).toBeNull();
  });

  it('locks the toggle and explains why once kicked off', () => {
    render(<MatchRow {...teams} status="locked" note="Kicked off 15:00." />);
    expect(radiosDisabled()).toBe(true);
    const meta = screen.getByText('Locked').closest('p');
    expect(meta?.textContent).toBe('LockedKicked off 15:00.');
    expect(screen.getByRole('group').getAttribute('aria-describedby')).toBe(meta?.id);
  });

  it('locks a postponed match too, with a warning badge', () => {
    render(<MatchRow {...teams} status="postponed" statusLabel="Pospuesto" />);
    expect(radiosDisabled()).toBe(true);
    expect(screen.getByText('Pospuesto').className).toMatch(/warning/);
  });

  it('can show a note on an open match', () => {
    render(<MatchRow {...teams} note="Kicks off 17:30" />);
    expect(screen.getByText('Kicks off 17:30')).toBeTruthy();
    expect(radiosDisabled()).toBe(false);
  });

  it('puts the score boxes between the teams, next to the Home and Away pick', () => {
    const onScoreChange = vi.fn();
    render(<MatchRow {...teams} score={{ home: 2, away: null }} onScoreChange={onScoreChange} />);
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    fireEvent.change(screen.getByRole('textbox', { name: 'Everton goals' }), {
      target: { value: '1' },
    });
    expect(onScoreChange).toHaveBeenCalledWith({ home: 2, away: 1 });
  });

  it('shows only the teams and the score without taps', () => {
    render(
      <MatchRow {...teams} taps={false} score={{ home: 2, away: 1 }} onScoreChange={vi.fn()} />,
    );
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(screen.getByRole('group', { name: 'Arsenal vs Everton' })).toBeTruthy();
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });

  it('covers a pick it can’t show, and starts a score only on the second tap (#619)', () => {
    const onScoreChange = vi.fn();
    render(
      <MatchRow
        {...teams}
        taps={false}
        score={{ home: null, away: null }}
        onScoreChange={onScoreChange}
        cover="Picked on another device"
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Arsenal v Everton Picked on another device Tap to change',
      }),
    );
    expect(onScoreChange).not.toHaveBeenCalled();
    expect(screen.queryByText('Picked on another device')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Tap to pick. Your saved pick counts until then./ }),
    );
    expect(onScoreChange).toHaveBeenCalledWith({ home: 0, away: 0 });
  });

  it('has no glass over a locked row or a row with a score', () => {
    const cover = 'Picked on another device';
    const { rerender } = render(
      <MatchRow
        {...teams}
        taps={false}
        score={{ home: 1, away: 0 }}
        onScoreChange={vi.fn()}
        cover={cover}
      />,
    );
    expect(screen.queryByText(cover)).toBeNull();
    rerender(
      <MatchRow
        {...teams}
        taps={false}
        status="locked"
        score={{ home: null, away: null }}
        onScoreChange={vi.fn()}
        cover={cover}
      />,
    );
    expect(screen.queryByText(cover)).toBeNull();
  });

  it('starts an empty score-only row at 0 : 0 with one tap anywhere on it (#481)', () => {
    const onScoreChange = vi.fn();
    render(
      <MatchRow
        {...teams}
        taps={false}
        score={{ home: null, away: null }}
        onScoreChange={onScoreChange}
      />,
    );
    expect(screen.queryAllByRole('textbox')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: /^Pick a score:\s*Arsenal\s*Everton/ }));
    expect(onScoreChange).toHaveBeenCalledWith({ home: 0, away: 0 });
  });

  it('moves the focus to the home plus button once the pick starts', () => {
    const { rerender } = render(
      <MatchRow
        {...teams}
        taps={false}
        score={{ home: null, away: null }}
        onScoreChange={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Pick a score:\s*Arsenal\s*Everton/ }));
    rerender(
      <MatchRow {...teams} taps={false} score={{ home: 0, away: 0 }} onScoreChange={vi.fn()} />,
    );
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Arsenal goals, increase' }),
    );
  });

  it('shows a locked score with no buttons once kicked off', () => {
    render(
      <MatchRow
        {...teams}
        taps={false}
        status="locked"
        score={{ home: 1, away: 1 }}
        onScoreChange={vi.fn()}
        note="Sealed"
      />,
    );
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryAllByRole('textbox')).toEqual([]);
    expect(screen.getByText('Arsenal goals: 1')).toBeTruthy();
  });

  it('keeps a locked empty score from starting', () => {
    render(
      <MatchRow
        {...teams}
        taps={false}
        status="locked"
        score={{ home: null, away: null }}
        onScoreChange={vi.fn()}
      />,
    );
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('gives a score-only card each team’s kit glow, except where it would blend in (#482)', () => {
    render(
      <MatchRow
        home={{ name: 'Fulham', colour: '#ffffff' }}
        away={{ name: 'Newcastle', colour: '#241f20' }}
        taps={false}
        score={{ home: 1, away: 0 }}
        onScoreChange={vi.fn()}
      />,
    );
    const card = screen.getByRole('group', { name: 'Fulham vs Newcastle' });
    expect(card.style.getPropertyValue('--kit-glow-home-light')).toBe('');
    expect(card.style.getPropertyValue('--kit-glow-home-dark')).toBe('#ffffff');
    expect(card.style.getPropertyValue('--kit-glow-away-light')).toBe('#241f20');
    expect(card.style.getPropertyValue('--kit-glow-away-dark')).toBe('');
  });

  it('shows a team’s uploaded logo big and faded behind its side, but not a shirt (#552)', () => {
    const { container } = render(
      <MatchRow
        home={{ name: 'Arsenal', colour: '#db0007', logo: '/logos/arsenal.png' }}
        away={{ name: 'Everton', colour: '#003399' }}
        taps={false}
        score={{ home: 1, away: 0 }}
        onScoreChange={vi.fn()}
      />,
    );
    const faded = container.querySelectorAll('[aria-hidden="true"] > img');
    expect(faded).toHaveLength(1);
    expect(faded[0]?.getAttribute('src')).toBe('/logos/arsenal.png');
    expect(faded[0]?.getAttribute('alt')).toBe('');
  });

  it('gives a team with a logo a weaker kit glow than one with the default shirt', () => {
    render(
      <MatchRow
        home={{ name: 'Arsenal', colour: '#db0007', logo: '/logos/arsenal.png' }}
        away={{ name: 'Wolves', colour: '#fdb913' }}
        taps={false}
        score={{ home: 1, away: 0 }}
        onScoreChange={vi.fn()}
      />,
    );
    const card = screen.getByRole('group', { name: 'Arsenal vs Wolves' });
    expect(card.style.getPropertyValue('--kit-glow-home-light')).toBe('#db0007');
    expect(card.style.getPropertyValue('--glow-home-opacity')).toBe('var(--opacity-kit-glow-logo)');
    expect(card.style.getPropertyValue('--kit-glow-away-light')).toBe('#fdb913');
    expect(card.style.getPropertyValue('--glow-away-opacity')).toBe('');
  });

  it('keeps the faded logos out of the empty card’s button name (#552)', () => {
    const { container } = render(
      <MatchRow
        home={{ name: 'Arsenal', colour: '#db0007', logo: '/logos/arsenal.png' }}
        away={{ name: 'Everton', colour: '#003399', logo: '/logos/everton.png' }}
        taps={false}
        score={{ home: null, away: null }}
        onScoreChange={vi.fn()}
      />,
    );
    expect(container.querySelectorAll('[aria-hidden="true"] > img')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: /^Pick a score:\s*Arsenal\s*Everton$/ }),
    ).toBeTruthy();
  });

  it('gives very dark kits a lighter glow in dark mode, so it still shows (#501)', () => {
    render(
      <MatchRow
        home={{ name: 'Aston Villa', colour: '#670e36' }}
        away={{ name: 'Everton', colour: '#003399' }}
        taps={false}
        score={{ home: 1, away: 0 }}
        onScoreChange={vi.fn()}
      />,
    );
    const card = screen.getByRole('group', { name: 'Aston Villa vs Everton' });
    expect(card.style.getPropertyValue('--kit-glow-home-light')).toBe('#670e36');
    expect(card.style.getPropertyValue('--kit-glow-home-dark')).not.toBe('');
    expect(card.style.getPropertyValue('--kit-glow-away-dark')).not.toBe('');
  });

  it('takes a picked score back with Clear, but not once locked (#484)', () => {
    reducedMotion(true);
    const onClear = vi.fn();
    const { rerender } = render(
      <MatchRow
        {...teams}
        taps={false}
        score={{ home: 2, away: 1 }}
        onScoreChange={vi.fn()}
        onClear={onClear}
      />,
    );
    const clear = screen.getByRole('button', { name: 'Clear pick: Arsenal v Everton' });
    expect(clear.textContent).toBe('Clear');
    fireEvent.click(clear);
    expect(onClear).toHaveBeenCalledTimes(1);

    rerender(
      <MatchRow
        {...teams}
        taps={false}
        status="locked"
        score={{ home: 2, away: 1 }}
        onScoreChange={vi.fn()}
        onClear={onClear}
      />,
    );
    expect(screen.queryByRole('button', { name: /^Clear pick/ })).toBeNull();
    vi.unstubAllGlobals();
  });

  describe('opening with the first tap (#630)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });
    const startPick = (cover?: string) => {
      const row = (score: ScoreValue, glass?: string) => (
        <MatchRow {...teams} taps={false} score={score} onScoreChange={vi.fn()} cover={glass} />
      );
      const { rerender } = render(row({ home: null, away: null }, cover));
      if (cover) fireEvent.click(screen.getByRole('button'));
      fireEvent.click(screen.getByRole('button'));
      rerender(row({ home: 0, away: 0 }));
    };

    it('keeps the hint while its row folds away, so the card does not jump', () => {
      reducedMotion(false);
      startPick('Picked on another device');
      const hint = 'Tap to pick. Your saved pick counts until then.';
      const text = screen.getByText(hint);
      // The text's fade ending doesn't count, only the row's fold.
      endAnimation(text);
      expect(screen.getByText(hint)).toBeTruthy();
      if (text.parentElement) endAnimation(text.parentElement);
      expect(screen.queryByText(hint)).toBeNull();
    });

    it('shows no hint on a card that had no glass (#659)', () => {
      reducedMotion(false);
      startPick();
      expect(screen.queryByText(/Tap to pick/)).toBeNull();
    });

    it('drops the hint at once with reduced motion', () => {
      reducedMotion(true);
      startPick('Picked on another device');
      expect(screen.queryByText(/Tap to pick/)).toBeNull();
    });
  });

  describe('closing with Clear (#532)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });
    const renderPicked = (onClear: () => void) =>
      render(
        <MatchRow
          {...teams}
          taps={false}
          score={{ home: 2, away: 1 }}
          onScoreChange={vi.fn()}
          onClear={onClear}
        />,
      );

    it('takes the pick back once the card has closed', () => {
      reducedMotion(false);
      const onClear = vi.fn();
      renderPicked(onClear);
      fireEvent.click(screen.getByRole('button', { name: 'Clear pick: Arsenal v Everton' }));
      expect(onClear).not.toHaveBeenCalled();
      const plus = screen.getByRole('button', { name: 'Arsenal goals, increase' });
      // The buttons' fade ending doesn't count, only the capsule's shrink.
      endAnimation(plus);
      expect(onClear).not.toHaveBeenCalled();
      if (plus.parentElement) endAnimation(plus.parentElement);
      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('shows no hint while the card closes (#659)', () => {
      reducedMotion(false);
      renderPicked(vi.fn());
      fireEvent.click(screen.getByRole('button', { name: 'Clear pick: Arsenal v Everton' }));
      expect(screen.queryByText(/Tap to pick/)).toBeNull();
    });

    it('still takes the pick back if the animation never ends', () => {
      reducedMotion(false);
      vi.useFakeTimers();
      const onClear = vi.fn();
      renderPicked(onClear);
      fireEvent.click(screen.getByRole('button', { name: 'Clear pick: Arsenal v Everton' }));
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('takes the pick back at once with reduced motion', () => {
      reducedMotion(true);
      const onClear = vi.fn();
      renderPicked(onClear);
      fireEvent.click(screen.getByRole('button', { name: 'Clear pick: Arsenal v Everton' }));
      expect(onClear).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the pick colour border only while the card is in use (#544)', () => {
    render(
      <>
        <MatchRow {...teams} taps={false} score={{ home: 2, away: 1 }} onScoreChange={vi.fn()} />
        <p>Outside</p>
      </>,
    );
    const capsule = () =>
      screen.getByRole('button', { name: 'Arsenal goals, increase' }).parentElement?.className;
    // A saved pick starts plain, until the card is used.
    expect(capsule()).toMatch(/quiet/);
    fireEvent.click(screen.getByText('Arsenal'));
    expect(capsule()).not.toMatch(/quiet/);
    fireEvent.pointerDown(screen.getByText('Outside'));
    expect(capsule()).toMatch(/quiet/);
    // The focus moving onto the card from the keyboard counts as using it.
    fireEvent.focusIn(screen.getByRole('textbox', { name: 'Everton goals' }));
    expect(capsule()).not.toMatch(/quiet/);
    // Minus at 0 turns disabled and drops the focus to nothing: the card is still in use.
    fireEvent.focusOut(screen.getByRole('button', { name: 'Everton goals, decrease' }), {
      relatedTarget: null,
    });
    expect(capsule()).not.toMatch(/quiet/);
    // Focus on something outside the card ends it.
    fireEvent.focusIn(screen.getByText('Outside'));
    expect(capsule()).toMatch(/quiet/);
  });

  it('keeps the pick colour border off when a finger only scrolls over the card', () => {
    render(
      <MatchRow {...teams} taps={false} score={{ home: 2, away: 1 }} onScoreChange={vi.fn()} />,
    );
    const capsule = () =>
      screen.getByRole('button', { name: 'Arsenal goals, increase' }).parentElement?.className;
    // A scroll starts with a pointerdown and ends with no click.
    fireEvent.pointerDown(screen.getByText('Arsenal'));
    fireEvent.pointerCancel(screen.getByText('Arsenal'));
    expect(capsule()).toMatch(/quiet/);
  });

  it('can colour a note about a problem', () => {
    render(<MatchRow {...teams} note="Not saved yet" noteTone="warning" />);
    expect(screen.getByText('Not saved yet').className).toMatch(/noteWarning/);
  });
});
