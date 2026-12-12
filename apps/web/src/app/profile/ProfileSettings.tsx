'use client';

import { Divider, Notice, SettingsRow, TextField } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import { setTheme } from '../../lib/theme/actions.ts';
import { saveEmailPreferences } from './actions.ts';
import styles from './profile.module.css';

import type { Theme } from '../../lib/theme/theme.ts';
import type { EmailPreferences } from '@kickoff/db';

interface ProfileSettingsProps {
  readonly theme: Theme;
  readonly emails: EmailPreferences;
}

const themeOptions = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

const reminderOptions = [
  { value: 'off', label: 'Off' },
  { value: 'day_before', label: '1 day' },
  { value: 'two_hours', label: '2 hours' },
  { value: 'custom', label: 'Custom' },
] as const;

/** The time a custom reminder starts at: the evening before a typical weekend deadline. */
const DEFAULT_REMINDER_TIME = '18:00';

/**
 * The settings that apply at once (Penpot: Appearance, Emails and reminders). Each change shows
 * straight away and saves in the background; if saving fails, it goes back and says so.
 */
export function ProfileSettings({
  theme: initialTheme,
  emails: initialEmails,
}: ProfileSettingsProps) {
  const [chosenTheme, setChosenTheme] = useState(initialTheme);
  const [emails, setEmails] = useState(initialEmails);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();

  const changeTheme = (next: Theme) => {
    setChosenTheme(next);
    const form = new FormData();
    form.set('theme', next);
    // The server action sets the cookie and the page re-renders in the new theme.
    startTransition(() => setTheme(form));
  };

  const changeEmails = (changes: Partial<EmailPreferences>) => {
    const before = emails;
    setEmails({ ...emails, ...changes });
    setFailed(false);
    startTransition(async () => {
      try {
        await saveEmailPreferences(changes);
      } catch {
        setEmails(before);
        setFailed(true);
      }
    });
  };

  return (
    <>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Appearance</h2>
        <div className={styles.card}>
          <SettingsRow
            control="choice"
            label="Theme"
            hint="System follows your phone or computer setting."
            options={themeOptions}
            value={chosenTheme}
            onChange={changeTheme}
          />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Emails and reminders</h2>
        {failed && (
          <Notice kind="danger" live>
            That change didn&apos;t save. Check your connection and try again.
          </Notice>
        )}
        <div className={styles.card}>
          <SettingsRow
            control="switch"
            label="Email me my picks"
            hint="A receipt when you submit, and your picks when they open. Until the first kickoff, only the device you picked on can show them."
            checked={emails.receiptEmails}
            onChange={(receiptEmails) => {
              changeEmails({ receiptEmails });
            }}
          />
          <Divider />
          <SettingsRow
            control="choice"
            label="Deadline reminder"
            hint="Before the deadline, only if you haven't picked yet"
            options={reminderOptions}
            value={emails.reminder}
            onChange={(reminder) => {
              // Custom starts at a sensible time, so the reminder works before the player sets one.
              changeEmails(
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
                label="Reminder time"
                hint="Sent at this time on the deadline day, or the day before if the deadline is earlier. In your time zone."
                defaultValue={emails.reminderTime ?? DEFAULT_REMINDER_TIME}
                step={60}
                required
                onBlur={(event) => {
                  const reminderTime = event.currentTarget.value;
                  if (/^\d{2}:\d{2}$/u.test(reminderTime) && reminderTime !== emails.reminderTime)
                    changeEmails({ reminderTime });
                }}
              />
            </div>
          )}
          <Divider />
          <SettingsRow
            control="switch"
            label="Weekly recap"
            hint="Results and table moves, written by Claude after the last game"
            checked={emails.weeklyRecap}
            onChange={(weeklyRecap) => {
              changeEmails({ weeklyRecap });
            }}
          />
          <Divider />
          <SettingsRow
            control="switch"
            label="Reveal alert"
            hint="When everyone's picks open at the deadline"
            checked={emails.revealAlerts}
            onChange={(revealAlerts) => {
              changeEmails({ revealAlerts });
            }}
          />
        </div>
      </section>
    </>
  );
}
