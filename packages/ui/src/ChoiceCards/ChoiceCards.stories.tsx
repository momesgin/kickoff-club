import { useState } from 'react';
import { expect, fn, userEvent } from 'storybook/test';

import { Button } from '../Button/Button.tsx';
import { PoolLogo } from '../PoolLogo/PoolLogo.tsx';
import { ChoiceCards } from './ChoiceCards.tsx';

import type { ChoiceCardsProps } from './ChoiceCards.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

type Style = 'home_away' | 'home_draw_away';

const pickStyles = [
  {
    value: 'home_away',
    label: 'Home or Away',
    description: 'Two choices per match. A draw counts for the away team.',
  },
  {
    value: 'home_draw_away',
    label: 'Home, Draw or Away',
    description: 'Three choices per match. Harder, and draws pay off.',
  },
] as const;

function Demo(props: ChoiceCardsProps<Style>) {
  const [value, setValue] = useState<Style | undefined>(props.value);
  return (
    <ChoiceCards
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange(next);
      }}
    />
  );
}

const meta = {
  title: 'Form/ChoiceCards',
  component: Demo,
  args: {
    legend: 'What players pick',
    options: pickStyles,
    value: 'home_away',
    onChange: fn(),
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Arrow keys move between the cards and choose, like any radio group. */
export const PickStyle: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: /Home or Away/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: /Home, Draw or Away/ })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('home_draw_away');
  },
};

/** With the competition's trophy in the tile, as on the competition step. */
export const Competition: Story = {
  args: {
    legend: 'Competition',
    showLegend: false,
    options: [
      {
        value: 'home_away',
        label: 'Premier League',
        description: 'England · 2026/27 · 20 teams · 380 matches',
        tile: <PoolLogo fallback="premier-league" />,
      },
    ],
  },
};

/** The chosen card can hold more to set, like the matchweek a league starts from. */
export const WithMoreToSet: Story = {
  args: {
    options: [
      { ...pickStyles[0], children: <Button fullWidth>Change the rules</Button> },
      pickStyles[1],
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Change the rules' })).toBeVisible();
    await userEvent.click(canvas.getByRole('radio', { name: /Home, Draw or Away/ }));
    await expect(canvas.queryByRole('button', { name: 'Change the rules' })).toBeNull();
  },
};

export const Stress: Story = {
  args: {
    options: [
      {
        value: 'home_away',
        label: 'Home or Away, with a very long name that has to wrap onto a second line',
        description:
          'Two choices per match. A draw counts for the away team, which is how most office leagues have always played it.',
        tile: 'PL',
      },
      pickStyles[1],
    ],
  },
  globals: { viewport: { value: 'narrow' } },
};
