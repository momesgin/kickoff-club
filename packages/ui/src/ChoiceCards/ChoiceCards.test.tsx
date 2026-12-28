import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ChoiceCards } from './ChoiceCards.tsx';

const styles = [
  {
    value: 'home_away',
    label: 'Home or Away',
    description: 'Two choices per match. A draw counts for the away team.',
  },
  { value: 'home_draw_away', label: 'Home, Draw or Away' },
] as const;

describe('ChoiceCards', () => {
  it('is a named group of radios with the chosen one checked', () => {
    render(
      <ChoiceCards
        legend="What players pick"
        options={styles}
        value="home_away"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('group', { name: 'What players pick' })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /Home or Away/ }).checked).toBe(
      true,
    );
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: 'Home, Draw or Away' }).checked,
    ).toBe(false);
  });

  it('reports the chosen value', () => {
    const onChange = vi.fn();
    render(
      <ChoiceCards
        legend="What players pick"
        options={styles}
        value="home_away"
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByText('Home, Draw or Away'));
    expect(onChange).toHaveBeenCalledWith('home_draw_away');
  });

  it('can hide the legend while keeping the group named', () => {
    render(
      <ChoiceCards
        legend="Competition"
        showLegend={false}
        options={[{ value: 'pl', label: 'Premier League', tile: 'PL' }]}
        value="pl"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Competition' })).toBeTruthy();
  });

  it('shows more to set only in the chosen card, outside the radio’s name', () => {
    const options = [
      {
        value: 'round',
        label: 'From a matchweek',
        children: <button type="button">Matchweek 18</button>,
      },
      {
        value: 'season',
        label: 'Whole season',
        children: <button type="button">Every matchweek</button>,
      },
    ];
    render(<ChoiceCards legend="Start" options={options} value="round" onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Matchweek 18' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Every matchweek' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'From a matchweek' })).toBeTruthy();
  });
});
