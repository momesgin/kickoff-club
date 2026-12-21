import { expect, fn, userEvent } from 'storybook/test';

import { ResultsCard } from '../ResultsCard/ResultsCard.tsx';
import { PickList } from './PickList.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Results/PickList',
  component: PickList,
  args: {
    label: 'Picks in Arsenal 2–1 Everton',
    rows: [
      {
        id: 'm',
        name: 'Mo',
        you: true,
        score: { home: 2, away: 1 },
        points: { kind: 'exact', points: 3 },
      },
      { id: 'e', name: 'Emad', score: { home: 3, away: 1 }, points: { kind: 'result', points: 1 } },
      { id: 's', name: 'Sara', score: { home: 1, away: 1 }, points: { kind: 'wrong', points: 0 } },
      { id: 'r', name: 'Reza' },
    ],
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof PickList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A score league at full time: each score with its points, you on top. */
export const Scores: Story = {
  play: async ({ canvas }) => {
    const rows = canvas.getAllByRole('listitem');
    await expect(rows[0]).toHaveTextContent(/You.*2 – 1.*\+3 exact/);
    await expect(rows.at(-1)).toHaveTextContent(/No pick/);
  },
};

/** Before full time: scores only, no badges yet. */
export const BeforeFullTime: Story = {
  args: {
    rows: [
      { id: 'm', name: 'Mo', you: true, score: { home: 2, away: 1 } },
      { id: 'e', name: 'Emad', score: { home: 0, away: 0 } },
    ],
  },
};

/** A home or away league: Home or Away with a tick or cross and 1 or 0. */
export const Sides: Story = {
  args: {
    mode: 'sides',
    label: 'Picks in Arsenal 2–1 Everton',
    rows: [
      {
        id: 'm',
        name: 'Mo',
        you: true,
        score: { home: 2, away: 1 },
        side: 'home',
        outcome: 'right',
      },
      { id: 'a', name: 'Ali', side: 'home', outcome: 'right' },
      { id: 'h', name: 'Hamid', score: { home: 1, away: 1 }, side: 'away', outcome: 'wrong' },
      { id: 's', name: 'Saeed' },
    ],
  },
};

/** A big league: only your row, and a button that opens everyone's picks. */
export const WithMore: Story = {
  args: {
    rows: [
      {
        id: 'm',
        name: 'Mo',
        you: true,
        score: { home: 2, away: 1 },
        points: { kind: 'exact', points: 3 },
      },
    ],
    more: { label: 'See all 1,480 picks', onSelect: fn() },
  },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'See all 1,480 picks' }));
    await expect(args.more?.onSelect).toHaveBeenCalled();
  },
};

/** A big league (#497): your row, the three most picked scores, and See all. */
export const BigLeague: Story = {
  args: {
    rows: [
      {
        id: 'm',
        name: 'Mo',
        you: true,
        score: { home: 2, away: 1 },
        points: { kind: 'exact', points: 3 },
      },
    ],
    mostPicked: [
      { score: { home: 2, away: 1 }, share: 31, points: { kind: 'exact', points: 3 } },
      { score: { home: 1, away: 1 }, share: 18, points: { kind: 'wrong', points: 0 } },
      { score: { home: 2, away: 0 }, share: 12, points: { kind: 'result', points: 1 } },
    ],
    more: { label: 'See all 1,480 picks', onSelect: fn() },
  },
  play: async ({ canvas }) => {
    const most = canvas.getByRole('region', { name: 'Most picked scores' });
    await expect(most).toHaveTextContent(/2 – 1.*31%.*\+3 exact/);
  },
};

/** Under its result, as on a league's Picks tab. */
export const InResultsCard: Story = {
  render: (args) => (
    <ResultsCard
      home={{ name: 'Arsenal', colour: '#d8232a' }}
      away={{ name: 'Everton', colour: '#1d4ed8' }}
      status="final"
      score={{ home: 2, away: 1 }}
    >
      <PickList {...args} />
    </ResultsCard>
  ),
};

/** 320px, long names: names cut, scores and badges stay put. */
export const Stress: Story = {
  args: {
    rows: [
      {
        id: 'm',
        name: 'Mohammad Mesgin with a very long display name',
        you: true,
        score: { home: 10, away: 10 },
        points: { kind: 'result', points: 1 },
      },
      { id: 'a', name: 'سارا', score: { home: 2, away: 1 }, points: { kind: 'exact', points: 3 } },
      {
        id: 'b',
        name: 'A player with an even longer display name than that',
        score: { home: 0, away: 3 },
        points: { kind: 'wrong', points: 0 },
      },
    ],
    more: { label: 'See all 1,480 picks', onSelect: fn() },
  },
  globals: { viewport: { value: 'narrow' } },
};
