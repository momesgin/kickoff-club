import { expect } from 'storybook/test';

import { PickDuel } from './PickDuel.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Results/PickDuel',
  component: PickDuel,
  args: {
    home: { name: 'Arsenal', colour: '#e30613' },
    away: { name: 'Chelsea', colour: '#034694' },
    centre: '2 – 1',
    yours: { text: '2 – 1', points: { kind: 'exact', points: 3 } },
    theirs: { text: '1 – 0', points: { kind: 'result', points: 1 } },
    theirName: 'Ali',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof PickDuel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FullTime: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Arsenal')).toBeVisible();
    await expect(canvas.getByText('Ali')).toBeVisible();
  },
};

/** On a wide card the logos and names are bigger (#657). */
export const Wide: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: (args) => (
    <div style={{ width: '38rem' }}>
      <PickDuel {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const { fontSize } = getComputedStyle(canvas.getByText('Arsenal'));
    await expect(parseFloat(fontSize)).toBeGreaterThan(17);
  },
};

/** Nobody has points until full time. */
export const Live: Story = {
  args: {
    centre: '1 – 0',
    note: { text: "Live 67'", live: true },
    yours: { text: '2 – 1' },
    theirs: { text: '0 – 0' },
  },
};

export const HomeAwayLeague: Story = {
  args: {
    yours: { text: 'Home', points: { kind: 'result', points: 1 } },
    theirs: { text: 'Away', points: { kind: 'wrong', points: 0 } },
  },
};

export const Stress: Story = {
  args: {
    home: { name: 'Wolverhampton', colour: '#fdb913' },
    away: { name: 'Nottingham Forest', colour: '#ffffff' },
    centre: '10 – 10',
    yours: { text: null },
    theirs: { text: '20 – 19', points: { kind: 'result', points: 1 } },
    theirName: 'Christopher Montgomery-Fitzgerald',
  },
  globals: { viewport: { value: 'narrow' } },
};
