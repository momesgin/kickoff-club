'use client';

import { Notice, SettingsRow } from '@kickoff/ui';
import { useState, useTransition } from 'react';

import { setTheme } from '../../lib/theme/actions.ts';
import { EmailOptions } from '../_shared/EmailOptions.tsx';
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
          <EmailOptions emails={emails} onChange={changeEmails} />
        </div>
      </section>
    </>
  );
}
