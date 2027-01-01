'use client';

import { Divider, Icon, SettingsRow } from '@kickoff/ui';
import { useId } from 'react';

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

/** Whole hours only: the reminders go out once an hour (#728). */
const reminderTimes = Array.from(
  { length: 24 },
  (_, hour) => `${String(hour).padStart(2, '0')}:00`,
);

/** An older choice like 12:15 shows as 12:00, which is when its reminder goes out. */
const wholeHour = (time: string) => `${time.slice(0, 2)}:00`;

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
  const timeId = useId();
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
          <label className={styles.label} htmlFor={timeId}>
            Reminder time
          </label>
          <div className={styles.selectWrap}>
            <select
              id={timeId}
              name="reminderTime"
              value={wholeHour(emails.reminderTime ?? DEFAULT_REMINDER_TIME)}
              onChange={(event) => {
                onChange({ reminderTime: event.target.value });
              }}
              aria-describedby={`${timeId}-hint`}
              className={styles.select}
            >
              {reminderTimes.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
            <Icon name="chevron-down" className={styles.selectIcon} />
          </div>
          <p id={`${timeId}-hint`} className={styles.hint}>
            Sent at this time on the deadline day, or the day before if the deadline is earlier. In
            your time zone.
          </p>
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
