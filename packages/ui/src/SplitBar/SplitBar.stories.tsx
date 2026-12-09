import { SplitBar } from './SplitBar.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Results/SplitBar',
  component: SplitBar,
  args: {
    home: { name: 'Arsenal', colour: '#db0007' },
    away: { name: 'Chelsea', colour: '#034694' },
    homeCount: 7,
    awayCount: 3,
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SplitBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Man Utd red clashes with Arsenal red, so the away side uses Man Utd's white second kit. */
export const ClashUsesSecondColour: Story = {
  args: { away: { name: 'Man Utd', colour: '#da291c', altColour: '#ffffff' }, awayCount: 4 },
};

/** Liverpool's second colour is red too, so the away side goes neutral. */
export const ClashFallsBackToNeutral: Story = {
  args: { away: { name: 'Liverpool', colour: '#c8102e', altColour: '#da291c' }, awayCount: 4 },
};

/** Light kits get ink counts; white gets an outline on light cards. */
export const LightKits: Story = {
  args: {
    home: { name: 'Wolves', colour: '#fdb913' },
    away: { name: 'Fulham', colour: '#ffffff' },
    homeCount: 5,
    awayCount: 5,
  },
};

export const WithDraw: Story = { args: { homeCount: 4, drawCount: 2, awayCount: 3 } };

export const OneSided: Story = { args: { homeCount: 10, awayCount: 0 } };

export const NoPicks: Story = { args: { homeCount: 0, awayCount: 0 } };

/** A 1-in-19 side keeps room for its count, at 320px. */
export const Stress: Story = {
  args: { homeCount: 18, awayCount: 1, drawCount: 1 },
  globals: { viewport: { value: 'narrow' } },
};
