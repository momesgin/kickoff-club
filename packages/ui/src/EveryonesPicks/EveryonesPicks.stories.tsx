import { expect, userEvent, within } from 'storybook/test';

import { EveryonesPicks } from './EveryonesPicks.tsx';

import type { PicksMatch, PlayerPick, PlayerPicks } from './EveryonesPicks.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const matches: PicksMatch[] = [
  ['LIV', 'Liverpool', '#C8102E', 'BRE', 'Brentford', '#FFC20E'],
  ['ARS', 'Arsenal', '#DB0007', 'CHE', 'Chelsea', '#034694'],
  ['MCI', 'Man City', '#6CABDD', 'TOT', 'Tottenham', '#FFFFFF'],
  ['NEW', 'Newcastle', '#241F20', 'AVL', 'Aston Villa', '#670E36'],
  ['EVE', 'Everton', '#003399', 'BHA', 'Brighton', '#0057B8'],
].map(([hc = '', hn = '', hk = '', ac = '', an = '', ak = '']) => ({
  id: hc,
  home: { code: hc, name: hn, colour: hk },
  away: { code: ac, name: an, colour: ak },
}));

const winners = ['home', 'home', 'away', 'away', 'home'] as const;
const names = [
  'Mo',
  'YNWA Reds',
  'Kaveh',
  'Michael Maunder',
  'Amir D',
  'Majid',
  'Lin',
  'Dev',
  'Ama',
  'Rory',
  'Priya',
  'Jo',
];

const players: PlayerPicks[] = names.map((name, i) => {
  const picks: Record<string, PlayerPick> = {};
  let correct = 0;
  matches.forEach((match, j) => {
    if (i === 7 && j === 4) return; // Dev forgot one.
    const side =
      (i + j) % 3 === 0 ? (winners[j] === 'home' ? 'away' : 'home') : (winners[j] ?? 'home');
    const right = side === winners[j];
    if (right) correct += 1;
    picks[match.id] = { side, outcome: right ? 'right' : 'wrong' };
  });
  return { id: name, name, rank: 0, correct, points: correct, picks, you: name === 'Mo' };
});
players.sort((a, b) => b.points - a.points);
for (const p of players) {
  p.rank = 1 + players.filter((o) => o.points > p.points).length;
  p.tied = players.filter((o) => o.points === p.points).length > 1;
}

const meta = {
  component: EveryonesPicks,
  args: { matches, players, counted: 5, caption: 'Everyone’s picks in matchweek 14' },
} satisfies Meta<typeof EveryonesPicks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Phone: Story = {
  globals: { viewport: { value: 'phone' } },
  play: async ({ canvas }) => {
    const list = within(canvas.getByRole('list', { name: 'Everyone’s picks in matchweek 14' }));
    const mo = list.getByText('Mo');
    await userEvent.click(mo);
    const row = mo.closest('details');
    await expect(row).toHaveAttribute('open');
    if (row) await expect(within(row).getByText('Liverpool v Brentford')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Show all 12 players' }));
    await expect(list.getByText('Jo')).toBeVisible();
  },
};

export const Wide: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table')).toBeVisible();
    await expect(canvas.getAllByRole('row')).toHaveLength(11);
  },
};

/** Still playing: picks for matches not yet finished show without a right or wrong. */
export const Live: Story = {
  args: {
    counted: 2,
    players: players.map((p) => ({
      ...p,
      picks: Object.fromEntries(
        Object.entries(p.picks).map(([id, pick], j) => [id, j < 2 ? pick : { side: pick.side }]),
      ),
    })),
  },
};

export const Stress: Story = {
  globals: { viewport: { value: 'phone' } },
  args: {
    players: [
      { ...players[0], name: 'Maximilian Featherstonehaugh-Smythe' } as PlayerPicks,
      ...players.slice(1, 3),
    ],
  },
};

/** A score league (#469): each pick is the typed score, coloured by what it earned. */
export const Scores: Story = {
  args: {
    players: [
      {
        id: 'mo',
        name: 'Mo',
        rank: 1,
        correct: 2,
        points: 4,
        you: true,
        picks: Object.fromEntries(
          matches.slice(0, 3).map((match, index) => [
            match.id,
            {
              side: 'home' as const,
              score: { home: 2, away: index },
              points: [3, 1, 0][index] ?? 0,
            },
          ]),
        ),
      },
    ],
  },
};
