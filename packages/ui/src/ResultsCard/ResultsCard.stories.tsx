import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { sampleLogo } from '../shared/sample-logos.ts';
import { ResultsCard } from './ResultsCard.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * What a waving logo's canvas shows: how much of it is drawn on, how many of its corners are, and
 * how much of its middle is white. A whole sample logo is round, with white letters in the middle.
 */
const look = (canvas: HTMLCanvasElement) => {
  const { width: size } = canvas;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, size, size).data ?? [];
  const part = (left: number, top: number, side: number, test: (at: number) => boolean) => {
    let count = 0;
    for (let y = top; y < top + side; y += 1) {
      for (let x = left; x < left + side; x += 1) if (test((y * size + x) * 4)) count += 1;
    }
    return count / (side * side);
  };
  const drawn = (at: number) => (pixels[at + 3] ?? 0) > 20;
  const white = (at: number) => drawn(at) && Math.min(...pixels.slice(at, at + 3)) > 200;
  const edge = Math.floor(size / 12);
  const corners = [
    [0, 0],
    [size - edge, 0],
    [0, size - edge],
    [size - edge, size - edge],
  ] as const;
  const third = Math.floor(size / 3);
  return {
    drawn: part(0, 0, size, drawn),
    corners: corners.filter(([x, y]) => part(x, y, edge, drawn) > 0.1).length,
    letters: part(third, third, third, white),
  };
};

const meta = {
  title: 'Results/ResultsCard',
  component: ResultsCard,
  args: {
    home: { name: 'Arsenal', colour: '#db0007' },
    away: { name: 'Chelsea', colour: '#034694' },
    status: 'final',
    score: { home: 2, away: 1 },
    split: { home: 7, away: 3 },
    yourPick: 'home',
    outcome: 'right',
  },
  decorators: [
    (Story, { parameters }) => (
      <div
        style={{
          maxWidth:
            parameters.wide === true ? '38rem' : 'calc(var(--size-input) + var(--space-40))',
        }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ResultsCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On a wide card the logos and names are bigger, with the logos next to the score (#657). */
export const Wide: Story = {
  parameters: { wide: true },
  args: {
    home: { name: 'Reds', colour: '#db0007', logo: sampleLogo('#db0007', 'R') },
    away: { name: 'Nottingham Forest', colour: '#dd0000' },
  },
  play: async ({ canvas, canvasElement }) => {
    const logo = canvasElement.querySelector('img[width]')?.getBoundingClientRect();
    const name = canvas.getByText('Reds').getBoundingClientRect();
    await expect(logo?.left).toBeGreaterThan(name.right);
    await expect(logo?.width).toBeGreaterThan(28);
  },
};

export const FullTimeRight: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('FT')).toBeVisible();
    await expect(canvas.getByRole('img', { name: '7 backed Arsenal, 3 Chelsea' })).toBeVisible();
    await expect(canvas.getByText('Arsenal').parentElement).toHaveTextContent(
      'Arsenal, your pick, right',
    );
  },
};

export const FullTimeWrong: Story = { args: { yourPick: 'away', outcome: 'wrong' } };

export const Missed: Story = { args: { yourPick: null, outcome: 'wrong' } };

/** A typed score and its points (#469), with the friends' league tap marked on the team. */
export const YourScore: Story = {
  args: {
    yourPick: 'home',
    outcome: 'right',
    yourScore: { home: 2, away: 1 },
    scorePoints: { kind: 'exact', points: 3 },
  },
};

export const YourScoreResult: Story = {
  args: { yourScore: { home: 3, away: 0 }, scorePoints: { kind: 'result', points: 1 } },
};

export const Live: Story = {
  args: { status: 'live', score: { home: 1, away: 1 }, minute: "67'", outcome: undefined },
};

/** Full time, before the result is confirmed: no right or wrong, and no points yet. */
export const Ended: Story = {
  args: {
    status: 'ended',
    score: { home: 3, away: 1 },
    outcome: undefined,
    yourScore: { home: 2, away: 1 },
  },
};

/** Several live cards at once: the kit colours move and the logos wave, not in step. */
export const LiveTogether: Story = {
  args: { status: 'live', score: { home: 1, away: 1 }, outcome: undefined },
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
      <ResultsCard
        {...args}
        home={{ name: 'Blues', colour: '#0057b8', logo: sampleLogo('#0057b8', 'BL') }}
        away={{ name: 'Reds', colour: '#db0007', logo: sampleLogo('#db0007', 'RE') }}
        yourScore={{ home: 1, away: 2 }}
        yourPick="away"
      />
      <ResultsCard
        {...args}
        home={{ name: 'Newcastle', colour: '#241f20' }}
        away={{ name: 'Fulham', colour: '#ffffff' }}
      />
      <ResultsCard
        {...args}
        home={{ name: 'Golds', colour: '#fdb913', logo: sampleLogo('#fdb913', 'GO') }}
        away={{ name: 'Navies', colour: '#034694', logo: sampleLogo('#034694', 'NA') }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const cloths = [...canvasElement.querySelectorAll('canvas')];
    await expect(cloths).toHaveLength(4);
    for (const cloth of cloths) {
      await waitFor(() => expect(cloth).toBeVisible());
      await waitFor(() => expect(look(cloth).drawn).toBeGreaterThan(0.5));
      // The whole logo, not a part of it made bigger.
      await expect(look(cloth).corners).toBe(0);
      await expect(look(cloth).letters).toBeGreaterThan(0.05);
    }
  },
};

/** Before kickoff nothing about anyone's picks shows, not even the split. */
export const Sealed: Story = {
  args: {
    status: 'sealed',
    score: undefined,
    kickoff: { time: '15:00', date: 'Sat 13 Dec' },
    yourPick: undefined,
    outcome: undefined,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Picks sealed until kickoff')).toBeVisible();
    await expect(canvas.queryByRole('img', { name: /backed/ })).toBeNull();
  },
};

/** On a league's Picks tab the page says once that picks are sealed, not every match (#594). */
export const SealedWithoutNote: Story = {
  args: { ...Sealed.args, sealedNote: false },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Picks sealed until kickoff')).toBeNull();
  },
};

/** After the deadline, a later match: picks are in the open, the score isn't there yet. */
export const Upcoming: Story = {
  args: {
    status: 'upcoming',
    score: undefined,
    kickoff: { time: '16:30', date: 'Sun 14 Dec' },
    outcome: undefined,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '7 backed Arsenal, 3 Chelsea' })).toBeVisible();
    await expect(canvas.getByText('Arsenal').parentElement).toHaveTextContent('Arsenal, your pick');
    await expect(canvas.queryByText('Picks sealed until kickoff')).toBeNull();
  },
};

/** After the reveal the whole card opens who picked what. */
export const Selectable: Story = {
  args: { onSelect: fn(), selectLabel: 'See who picked what in Arsenal 2–1 Chelsea' },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /See who picked what/ }));
    await expect(args.onSelect).toHaveBeenCalledOnce();
  },
};

export const Corrected: Story = {
  args: {
    status: 'corrected',
    correction: 'The data feed showed 1–1. Mo (admin) fixed it at 14:05.',
  },
};

/** Clashing reds: Man Utd's side of the bar uses their white second kit. */
export const KitClash: Story = {
  args: {
    away: { name: 'Man Utd', colour: '#da291c', altColour: '#ffffff' },
    split: { home: 6, away: 4 },
  },
};

export const WithDraw: Story = {
  args: { score: { home: 1, away: 1 }, split: { home: 4, draw: 3, away: 3 }, yourPick: 'draw' },
};

/** Long names truncate and keep the tick at 320px. */
/** The raised card's kit glow (#501): very dark kits glow in a lighter tone on the dark card. */
export const Kits: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
      <ResultsCard
        {...args}
        home={{ name: 'Aston Villa', colour: '#670e36' }}
        away={{ name: 'Everton', colour: '#003399' }}
      />
      <ResultsCard
        {...args}
        home={{ name: 'Fulham', colour: '#ffffff' }}
        away={{ name: 'Newcastle', colour: '#241f20' }}
        yourPick="away"
        outcome="wrong"
      />
    </div>
  ),
};

/** Uploaded logos show big and faded behind each side, under a weaker kit glow (#552). */
export const Logos: Story = {
  args: {
    home: { name: 'Reds', colour: '#db0007', logo: sampleLogo('#db0007', 'R') },
    away: { name: 'Blues', colour: '#034694', logo: sampleLogo('#034694', 'B') },
  },
  play: async ({ canvas }) => {
    // The logos and the glow run past the card's edges. Scrolling something in the card into view
    // must not scroll the card's contents up inside it.
    const card = canvas.getByRole('article');
    card.scrollTop = 100;
    await expect(card.scrollTop).toBe(0);
  },
};

export const Stress: Story = {
  args: {
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    score: { home: 10, away: 11 },
    split: { home: 18, away: 1 },
    yourPick: 'away',
    outcome: 'right',
  },
  globals: { viewport: { value: 'narrow' } },
};
