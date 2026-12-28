'use client';

import { useActionState, useState } from 'react';

import { maxNameLength } from '../../lib/auth/session.ts';
import { useBrowserValue } from '../../lib/browser.ts';
import styles from '../sign-in/auth.module.css';
import { saveWelcome } from './actions.ts';

import type { TimeZoneOption } from '../../lib/onboarding/time-zones.ts';

interface WelcomeFormProps {
  readonly initialName: string;
  readonly timeZones: readonly TimeZoneOption[];
}

export function WelcomeForm({ initialName, timeZones }: WelcomeFormProps) {
  const [state, action, pending] = useActionState(saveWelcome, null);
  // Suggest the browser's own zone until the person picks one. The server can't know it.
  const browserZone = useBrowserValue(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    'UTC',
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const timeZone =
    chosen ?? (timeZones.some((zone) => zone.value === browserZone) ? browserZone : 'UTC');

  return (
    <form action={action} className={styles.form}>
      <label className={styles.label} htmlFor="name">
        Your name
      </label>
      <p className={styles.text} id="name-hint">
        Every Kickoff Club player can see this name. A first name or nickname is fine.
      </p>
      <input
        id="name"
        name="name"
        defaultValue={initialName}
        required
        maxLength={maxNameLength}
        // The player's own first name: browsers offer it from the contact card. Not `name`, which
        // would put a full name on a table other players see (#159).
        autoComplete="given-name"
        dir="auto"
        aria-describedby="name-hint"
        aria-invalid={state?.errors.name ? true : undefined}
        className={styles.input}
      />
      {state?.errors.name && (
        <p className={styles.error} role="alert">
          {state.errors.name}
        </p>
      )}

      <label className={styles.label} htmlFor="timeZone">
        Time zone
      </label>
      <p className={styles.text} id="zone-hint">
        Kickoff times and deadlines use this.
      </p>
      <select
        id="timeZone"
        name="timeZone"
        value={timeZone}
        onChange={(event) => {
          setChosen(event.target.value);
        }}
        aria-describedby="zone-hint"
        className={styles.input}
      >
        {timeZones.map((zone) => (
          <option key={zone.value} value={zone.value}>
            {zone.label}
          </option>
        ))}
      </select>
      {state?.errors.timeZone && (
        <p className={styles.error} role="alert">
          {state.errors.timeZone}
        </p>
      )}

      <button type="submit" className={styles.primary} disabled={pending}>
        {pending ? 'Saving…' : 'Continue'}
      </button>
    </form>
  );
}
