import { useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import { Stepper } from './Stepper.tsx';

import type { StepperProps } from './Stepper.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

function Interactive(props: Omit<StepperProps, 'value' | 'onChange'> & { start?: number }) {
  const [value, setValue] = useState(props.start ?? 0);
  return <Stepper {...props} value={value} onChange={setValue} />;
}

const meta = {
  title: 'Form/Stepper',
  component: Stepper,
  args: { label: 'Brentford', value: 2, onChange: () => undefined },
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <Interactive label={args.label} start={2} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Brentford' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('3');
  },
};

/** At zero the minus button is disabled. */
export const AtMinimum: Story = {
  render: (args) => <Interactive label={args.label} start={0} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Decrease Brentford' })).toBeDisabled();
  },
};

/** Both teams, as in the correct-result sheet. */
export const Score: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 'var(--space-12)', flexWrap: 'wrap' }}>
      <Interactive label="Brentford" start={2} />
      <Interactive label="Wolves" start={1} />
    </div>
  ),
};

/** Label on the left and buttons on the right, as a setting inside a card (Create a pool). */
export const Row: Story = {
  render: () => (
    <div
      style={{
        maxWidth: 'calc(var(--space-64) * 6)',
        padding: 'var(--space-12) var(--space-16)',
        border: 'var(--border-width-thin) solid var(--color-border-default)',
        borderRadius: 'var(--radius-lg)',
        background: 'var(--color-bg-surface)',
      }}
    >
      <Interactive label="Points per correct pick" layout="row" start={1} min={1} max={5} />
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Points per correct pick' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('2');
  },
};

export const Stress: Story = {
  render: () => <Interactive label="Brighton and Hove Albion" start={10} />,
  globals: { viewport: { value: 'narrow' } },
};

/** A long label in the row layout wraps instead of pushing the buttons off the screen. */
export const RowStress: Story = {
  render: () => (
    <Interactive
      label="Points for every correct pick in a matchweek, including postponed ones"
      layout="row"
      start={3}
    />
  ),
  globals: { viewport: { value: 'narrow' } },
};
