'use client';

import { Divider, SettingsRow, TextField } from '@kickoff/ui';

import styles from './EmailOptions.module.css';

import type { EmailPreferences } from '@kickoff/db';

const reminderOptions = [
  { value: 'off', label: 'Off' },
  { value: 'day_before', label: '1 day' },
  { value: 'two_hours', label: '2 hours' },
  { value: 'custom', label: 'Custom' },
] as const;

/** The time a custom reminder starts at: the evening before a typical weekend deadline. */
const DEFAULT_REMINDER_TIME = '18:00';

/**
 * The rows that choose which emails a player gets: on the welcome page, which saves them with
 * Continue (#715), and in Profile, which saves each change at once.
 */
export function EmailOptions({
  emails,
  onChange,
}: {
  readonly emails: EmailPreferences;
  readonly onChange: (changes: Partial<EmailPreferences>) => void;
}) {
  return (
    <>
      <SettingsRow
        control="choice"
        label="Deadline reminder"
        hint="Before the deadline, only if you haven't picked yet"
        options={reminderOptions}
        value={emails.reminder}
        onChange={(reminder) => {
          // Custom starts at a sensible time, so the reminder works before the player sets one.
          onChange(
            reminder === 'custom' && emails.reminderTime === null
              ? { reminder, reminderTime: DEFAULT_REMINDER_TIME }
              : { reminder },
          );
        }}
      />
      {emails.reminder === 'custom' && (
        <div className={styles.customTime}>
          <TextField
            type="time"
            name="reminderTime"
            label="Reminder time"
            hint="Sent at this time on the deadline day, or the day before if the deadline is earlier. In your time zone."
            defaultValue={emails.reminderTime ?? DEFAULT_REMINDER_TIME}
            step={60}
            required
            // Not on blur: closing the tab or the app would lose the new time (#728).
            onChange={(event) => {
              const reminderTime = event.currentTarget.value;
              if (/^\d{2}:\d{2}$/u.test(reminderTime) && reminderTime !== emails.reminderTime)
                onChange({ reminderTime });
            }}
          />
        </div>
      )}
      <Divider />
      <SettingsRow
        control="switch"
        label="Email me my picks"
        hint="Your picks when they open. Until the first kickoff, only the device you picked on can show them."
        checked={emails.receiptEmails}
        onChange={(receiptEmails) => {
          onChange({ receiptEmails });
        }}
      />
      <Divider />
      <SettingsRow
        control="switch"
        label="Reveal alert"
        hint="When everyone's picks open at the deadline"
        checked={emails.revealAlerts}
        onChange={(revealAlerts) => {
          onChange({ revealAlerts });
        }}
      />
    </>
  );
}
