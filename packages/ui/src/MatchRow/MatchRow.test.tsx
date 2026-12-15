import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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

  it('can colour a note about a problem', () => {
    render(<MatchRow {...teams} note="Not saved yet" noteTone="warning" />);
    expect(screen.getByText('Not saved yet').className).toMatch(/noteWarning/);
  });
});
