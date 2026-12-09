import { expect } from 'storybook/test';

import { Button } from '../Button/Button.tsx';
import { ActionRow } from './ActionRow.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Lists/ActionRow',
  component: ActionRow,
  args: {
    name: 'Michael Maunder',
    detail: 'Opened the app yesterday',
    actions: (
      <Button kind="secondary" aria-label="Remind Michael Maunder">
        Remind
      </Button>
    ),
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof ActionRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Remind: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Remind Michael Maunder' })).toBeVisible();
  },
};

/** After reminding: the button says so and can't be pressed again for a while. */
export const Sent: Story = {
  args: {
    detail: 'Reminded just now',
    actions: (
      <Button kind="outline" disabled>
        Sent
      </Button>
    ),
  },
};

/** A join request on an invite-link pool. */
export const Approve: Story = {
  args: {
    name: 'Sara K',
    detail: 'New player',
    actions: (
      <>
        <Button kind="outline" aria-label="Decline Sara K">
          Decline
        </Button>
        <Button kind="secondary" aria-label="Approve Sara K">
          Approve
        </Button>
      </>
    ),
  },
};

export const Stress: Story = {
  args: {
    name: 'Michael Maunder-Fitzgerald the Third',
    detail: 'Hasn’t opened the app since Matchweek 9',
  },
  globals: { viewport: { value: 'narrow' } },
};
