import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ScoreStepper } from './ScoreStepper.tsx';

import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';

const setUp = (value: ScoreValue, props: { max?: number } = {}) => {
  const onChange = vi.fn();
  render(
    <ScoreStepper
      homeName="Brentford"
      awayName="Newcastle"
      value={value}
      onChange={onChange}
      {...props}
    />,
  );
  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
  return { onChange, button };
};

describe('ScoreStepper', () => {
  it('shows dashes and no buttons while the score is empty', () => {
    setUp({ home: null, away: null });
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryAllByRole('textbox')).toEqual([]);
    // The dashes and the colon are drawn in CSS, so no text is read out.
    expect(document.body.textContent).toBe('');
  });

  it('has a plus and a minus button for each side once picked', () => {
    const { button } = setUp({ home: 2, away: 1 });
    expect(button('Brentford goals, increase')).toBeTruthy();
    expect(button('Brentford goals, decrease')).toBeTruthy();
    expect(button('Newcastle goals, increase')).toBeTruthy();
    expect(button('Newcastle goals, decrease')).toBeTruthy();
  });

  it('steps one side by one and keeps the other', () => {
    const { onChange, button } = setUp({ home: 2, away: 1 });
    fireEvent.click(button('Brentford goals, increase'));
    expect(onChange).toHaveBeenLastCalledWith({ home: 3, away: 1 });
    fireEvent.click(button('Newcastle goals, decrease'));
    expect(onChange).toHaveBeenLastCalledWith({ home: 2, away: 0 });
  });

  it('turns minus off at 0 and plus off at the most goals', () => {
    const { button } = setUp({ home: 0, away: 20 });
    expect(button('Brentford goals, decrease').disabled).toBe(true);
    expect(button('Brentford goals, increase').disabled).toBe(false);
    expect(button('Newcastle goals, increase').disabled).toBe(true);
  });

  it('counts an empty side as 0 when a button is pressed on a half-typed score', () => {
    const { onChange, button } = setUp({ home: 2, away: null });
    fireEvent.click(button('Newcastle goals, increase'));
    expect(onChange).toHaveBeenLastCalledWith({ home: 2, away: 1 });
  });

  it('can still be typed into', () => {
    const { onChange } = setUp({ home: 0, away: 0 });
    fireEvent.change(screen.getByRole('textbox', { name: 'Newcastle goals' }), {
      target: { value: '4' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ home: 0, away: 4 });
  });

  it('reads out the new score after a press', () => {
    const { button } = setUp({ home: 1, away: 1 });
    fireEvent.click(button('Brentford goals, increase'));
    expect(screen.getByText('Brentford 2, Newcastle 1').getAttribute('aria-live')).toBe('polite');
  });

  it('shows a locked score with no buttons', () => {
    render(
      <ScoreStepper
        homeName="Brentford"
        awayName="Newcastle"
        value={{ home: 1, away: 0 }}
        disabled
      />,
    );
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.getByText('Brentford goals: 1')).toBeTruthy();
    expect(screen.getByText('Newcastle goals: 0')).toBeTruthy();
  });

  it('takes labels for translations', () => {
    render(
      <ScoreStepper
        homeName="Betis"
        awayName="Sevilla"
        value={{ home: 0, away: 0 }}
        onChange={vi.fn()}
        goalsLabel={(team) => `Goles de ${team}`}
        stepLabel={(team, step) => `${step === 'increase' ? 'Más' : 'Menos'} goles de ${team}`}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Goles de Betis' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Más goles de Sevilla' })).toBeTruthy();
  });
});
