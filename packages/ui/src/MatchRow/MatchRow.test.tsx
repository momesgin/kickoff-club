import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatchRow } from './MatchRow.tsx';

const teams = {
  home: { name: 'Arsenal', colour: '#db0007' },
  away: { name: 'Everton', colour: '#003399' },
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
    render(<MatchRow {...teams} taps={false} score={{ home: null, away: null }} />);
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(screen.getByRole('group', { name: 'Arsenal vs Everton' })).toBeTruthy();
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
  });

  it('locks the score boxes once kicked off', () => {
    render(
      <MatchRow
        {...teams}
        taps={false}
        status="locked"
        score={{ home: 1, away: 1 }}
        note="Sealed"
      />,
    );
    for (const box of screen.getAllByRole('textbox')) expect(box.matches(':disabled')).toBe(true);
  });

  it('can colour a note about a problem', () => {
    render(<MatchRow {...teams} note="Not saved yet" noteTone="warning" />);
    expect(screen.getByText('Not saved yet').className).toMatch(/noteWarning/);
  });
});
