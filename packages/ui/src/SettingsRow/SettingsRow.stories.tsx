import { useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import { PoolLogo } from '../PoolLogo/PoolLogo.tsx';
import { SettingsRow } from './SettingsRow.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const reminderOptions = [
  { value: 'off', label: 'Off' },
  { value: '1d', label: '1 day' },
  { value: '2h', label: '2 hours' },
] as const;

/** The four Penpot variants as they appear together on the profile page. */
function Settings({ initiallyOn = true }: { initiallyOn?: boolean }) {
  const [receipt, setReceipt] = useState(initiallyOn);
  const [reminder, setReminder] = useState<(typeof reminderOptions)[number]['value']>('1d');

  return (
    <div>
      <SettingsRow
        control="switch"
        label="Pick receipt email"
        hint="A copy of your sealed picks each time you submit"
        checked={receipt}
        onChange={setReceipt}
      />
      <SettingsRow
        control="value"
        label="Time zone"
        hint="Kickoff times and deadlines use this"
        value="Vancouver"
        href="#time-zone"
      />
      <SettingsRow
        control="choice"
        label="Deadline reminder"
        hint="Before the deadline, only if you haven’t picked yet"
        options={reminderOptions}
        value={reminder}
        onChange={setReminder}
      />
      <SettingsRow label="Email" hint="Signed in with Google" />
      <SettingsRow
        label="Sunday League"
        hint="Playing in Premier League 2026/27"
        leading={<PoolLogo fallback="premier-league" />}
      />
    </div>
  );
}

const meta = {
  title: 'Lists/SettingsRow',
  component: Settings,
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof Settings>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tapping anywhere on the switch row toggles it; the value row is a link to its own page. */
export const AllControls: Story = {
  play: async ({ canvas }) => {
    const receipt = canvas.getByRole('switch', { name: /Pick receipt email/ });
    await expect(receipt).toBeChecked();
    await userEvent.click(canvas.getByText('A copy of your sealed picks each time you submit'));
    await expect(receipt).not.toBeChecked();
    await expect(canvas.getByRole('link', { name: /Time zone/ })).toHaveAttribute(
      'href',
      '#time-zone',
    );
    await userEvent.click(canvas.getByRole('radio', { name: '2 hours' }));
    await expect(canvas.getByRole('radio', { name: '2 hours' })).toBeChecked();
    await expect(canvas.getByRole('group', { name: /Deadline reminder/ })).toBeVisible();
  },
};

export const Off: Story = { args: { initiallyOn: false } };

export const Stress: Story = {
  globals: { viewport: { value: 'narrow' } },
  render: () => (
    <div>
      <SettingsRow
        control="switch"
        label="Email me everyone’s picks after the deadline passes"
        hint="Sent once per matchweek, as soon as the first match kicks off and picks unseal"
        checked
        onChange={() => undefined}
      />
      <SettingsRow
        control="value"
        label="Time zone"
        hint="Kickoff times and deadlines use this"
        value="America/Argentina/ComodRivadavia"
        href="#"
      />
    </div>
  ),
};
