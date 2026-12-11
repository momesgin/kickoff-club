import { expect } from 'storybook/test';

import { StepProgress } from './StepProgress.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Form/StepProgress',
  component: StepProgress,
  args: { step: 2, total: 4, label: 'Name and prize' },
  // It lives on the dark header, so the stories show it there.
  decorators: [
    (Story) => (
      <div style={{ padding: 'var(--space-16)', background: 'var(--color-bg-header-start)' }}>
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof StepProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const title = canvas.getByText('Step 2 of 4 · Name and prize');
    await expect(title).toBeVisible();
    // Body size, so it reads at a glance (#166).
    await expect(getComputedStyle(title).fontSize).toBe('15px');
  },
};

export const FirstStep: Story = { args: { step: 1, label: 'Competition' } };

export const LastStep: Story = { args: { step: 4, label: 'Invite players' } };

/** A long step name at 320px wraps under the count. */
export const Stress: Story = {
  args: { label: 'Name, short description and a prize note for the season' },
  globals: { viewport: { value: 'narrow' } },
  play: async ({ canvasElement }) => {
    // At 320px the bigger title wraps instead of running off the side.
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
