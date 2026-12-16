import { expect, userEvent } from 'storybook/test';

import { Button } from '../Button/Button.tsx';
import { SettingsRow } from '../SettingsRow/SettingsRow.tsx';
import { TextField } from '../TextField/TextField.tsx';
import { SettingsDisclosure } from './SettingsDisclosure.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const editor = (label: string, value: string) => (
  <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
    <TextField label={label} name="value" defaultValue={value} />
    <Button kind="secondary" fullWidth>
      Save
    </Button>
  </div>
);

/** Pool settings: each row opens in place, one at a time. */
function Settings({ open }: { open?: string }) {
  return (
    <div>
      <SettingsDisclosure
        label="Name"
        hint="Shown to every player"
        value="Sunday Picks"
        group="settings"
        defaultOpen={open === 'name'}
      >
        {editor('League name', 'Sunday Picks')}
      </SettingsDisclosure>
      <SettingsDisclosure
        label="Prize note"
        hint="None yet. No money goes through Kickoff Club."
        group="settings"
        defaultOpen={open === 'prize'}
      >
        {editor('Prize note', '')}
      </SettingsDisclosure>
      <SettingsRow label="Competition" hint="Premier League 2026/27" />
    </div>
  );
}

const meta = {
  title: 'Lists/SettingsDisclosure',
  component: Settings,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Settings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const NameOpen: Story = { args: { open: 'name' } };

export const OpensOnPress: Story = {
  play: async ({ canvas }) => {
    // The field's own label is also "Prize note", so press the row's label, in the summary.
    await userEvent.click(canvas.getByText('Prize note', { selector: 'summary span' }));
    await expect(canvas.getByLabelText('Prize note')).toBeVisible();
  },
};
