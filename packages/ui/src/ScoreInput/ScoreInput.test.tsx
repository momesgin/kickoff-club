import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { readGoals, ScoreInput } from './ScoreInput.tsx';

import type { ScoreValue } from './ScoreInput.tsx';

describe('readGoals', () => {
  it.each([
    ['0', 0],
    ['7', 7],
    ['20', 20],
    [' 3 ', 3],
    ['', null],
    ['21', undefined],
    ['abc', undefined],
  ])('%j → %j', (text, expected) => {
    expect(readGoals(text, 20)).toBe(expected);
  });
});

describe('ScoreInput', () => {
  const setUp = (value: ScoreValue = { home: null, away: null }) => {
    const onChange = vi.fn();
    render(
      <ScoreInput homeName="Brentford" awayName="Newcastle" value={value} onChange={onChange} />,
    );
    return {
      onChange,
      home: screen.getByRole('textbox', { name: 'Brentford goals' }),
      away: screen.getByRole('textbox', { name: 'Newcastle goals' }),
    };
  };

  it('has a box for each team, with the number keyboard', () => {
    const { home, away } = setUp();
    expect(home.getAttribute('inputmode')).toBe('numeric');
    expect(away.getAttribute('placeholder')).toBe('–');
  });

  it('sends each typed number, and moves on once the home box is done', () => {
    const { onChange, home, away } = setUp();
    fireEvent.change(home, { target: { value: '3' } });
    expect(onChange).toHaveBeenLastCalledWith({ home: 3, away: null });
    expect(document.activeElement).toBe(away);
  });

  it('stays on the home box while another digit could follow', () => {
    const { home, away } = setUp();
    home.focus();
    fireEvent.change(home, { target: { value: '1' } });
    expect(document.activeElement).not.toBe(away);
  });

  it('ignores letters and numbers above the most goals', () => {
    const { onChange, away } = setUp({ home: 2, away: null });
    fireEvent.change(away, { target: { value: 'x' } });
    fireEvent.change(away, { target: { value: '25' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clears a box', () => {
    const { onChange, home } = setUp({ home: 2, away: 1 });
    fireEvent.change(home, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith({ home: null, away: 1 });
  });

  it('shows a score that can’t change once locked', () => {
    render(<ScoreInput homeName="A" awayName="B" value={{ home: 1, away: 0 }} disabled />);
    expect(screen.getByRole('textbox', { name: 'A goals' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('textbox', { name: 'B goals' })).toHaveProperty('value', '0');
  });
});
