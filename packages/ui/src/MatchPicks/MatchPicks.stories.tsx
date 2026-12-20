import { expect, waitFor, within } from 'storybook/test';

import { Sheet } from '../Sheet/Sheet.tsx';
import { MatchPicks } from './MatchPicks.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const names = ['Sara', 'Ali', 'Kaveh', 'Nima', 'Leila', 'Reza', 'Dara', 'Shirin', 'Omid', 'Tara'];

const meta = {
  title: 'Results/MatchPicks',
  component: MatchPicks,
  args: {
    home: { name: 'Fulham', colour: '#ffffff' },
    away: { name: 'Brentford', colour: '#e30613' },
    players: [
      { id: 'you', name: 'Mo', pick: 'away', you: true },
      ...names.map((name, index) => ({
        id: name,
        name,
        pick: (['away', 'home', 'away', 'draw', 'away', 'home'] as const)[index],
      })),
    ],
    winner: 'away',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof MatchPicks>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Full time: the winners first with a tick, you on top of your group, no pick last. */
export const FullTime: Story = {
  play: async ({ canvas }) => {
    const groups = canvas.getAllByRole('heading', { level: 3 });
    await expect(groups[0]).toHaveTextContent(/Brentford/);
    await expect(groups.at(-1)).toHaveTextContent(/No pick/);
    const winners = groups[0]?.closest('section');
    await expect(winners).toBeTruthy();
    if (winners) {
      await expect(within(winners).getAllByRole('listitem')[0]).toHaveTextContent('Mo (you)');
    }
  },
};

/** Live or still to play: groups in match order, no ticks or crosses yet. */
export const BeforeFullTime: Story = { args: { winner: undefined } };

export const DrawWon: Story = { args: { winner: 'draw' } };

/** Inside the sheet it opens in, as on the Results page. */
export const InSheet: Story = {
  render: (args) => (
    <Sheet
      open
      onClose={() => undefined}
      title="Fulham 0 – 2 Brentford"
      subtitle="Full time · 11 picks"
      centred
    >
      <MatchPicks {...args} />
    </Sheet>
  ),
  play: async () => {
    const sheet = within(document.body).getByRole('dialog', { name: 'Fulham 0 – 2 Brentford' });
    // On desktop the dialog fades in, so wait for it.
    await waitFor(() => expect(sheet).toBeVisible());
  },
};

export const InSheetDesktop: Story = {
  ...InSheet,
  globals: { viewport: { value: 'desktop' } },
};

/** 320px, long names and logos: names truncate, counts stay put. */
export const Stress: Story = {
  args: {
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    players: [
      { id: 'you', name: 'Mohammad Mesgin with a very long display name', pick: 'home', you: true },
      { id: 'b', name: 'سارا', pick: 'away' },
      ...Array.from({ length: 20 }, (_, index) => ({
        id: String(index),
        name: `Player ${String(index + 1)}`,
        pick: index % 3 === 0 ? undefined : ('home' as const),
      })),
    ],
  },
  globals: { viewport: { value: 'narrow' } },
};

/** A score league at full time (#469): exact scores first, each player with their score. */
export const Scores: Story = {
  args: {
    mode: 'scores',
    players: [
      { id: 'm', name: 'Mo', you: true, score: { home: 2, away: 1 }, points: 'exact' },
      { id: 'n', name: 'Neda', score: { home: 2, away: 1 }, points: 'exact' },
      { id: 'a', name: 'Ali', score: { home: 1, away: 0 }, points: 'result' },
      { id: 'r', name: 'Reza', score: { home: 1, away: 1 }, points: 'wrong' },
      { id: 'j', name: 'Jen' },
    ],
  },
};
