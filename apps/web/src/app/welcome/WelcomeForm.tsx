'use client';

import { Avatar, Button, Icon, TextField } from '@kickoff/ui';
import { useActionState, useId, useState } from 'react';

import { maxNameLength } from '../../lib/auth/session.ts';
import { useBrowserValue } from '../../lib/browser.ts';
import { saveWelcome } from './actions.ts';
import styles from './welcome.module.css';

import type { TimeZoneOption } from '../../lib/onboarding/time-zones.ts';

/** The browser's time zone, or '' when it has none to give: a browser that hides it says UTC. */
const browserTimeZone = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone as string | undefined;
  return zone === undefined || zone === 'UTC' || zone === 'Etc/UTC' ? '' : zone;
};

/**
 * Asks for the player's name only. The time zone comes from the browser, and Profile changes it.
 * When the browser doesn't give a zone we know, the form asks for that too, so deadlines never
 * silently show in the wrong zone (#715).
 */
export function WelcomeForm({
  initialName,
  timeZones,
}: {
  readonly initialName: string;
  readonly timeZones: readonly TimeZoneOption[];
}) {
  const [state, action, pending] = useActionState(saveWelcome, null);
  const [name, setName] = useState(initialName);
  // The server can't know the zone, so its render neither asks for one nor sends one.
  const browserZone = useBrowserValue<string | null>(browserTimeZone, null);
  const askForZone = browserZone === '' || state?.errors.timeZone !== undefined;

  return (
    <form action={action} className={styles.form}>
      <div className={styles.fields}>
        <div className={styles.intro}>
          <span className={styles.avatar}>
            <Avatar name={name} you />
          </span>
          <h1 className={styles.title}>What should we call you?</h1>
          <p className={styles.text}>
            Every Kickoff Club player can see this name. A first name or nickname is fine.
          </p>
        </div>
        <TextField
          label="Your name"
          name="name"
          defaultValue={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
          required
          maxLength={maxNameLength}
          // The player's own first name: browsers offer it from the contact card. Not `name`, which
          // would put a full name on a table other players see (#159).
          autoComplete="given-name"
          dir="auto"
          error={state?.errors.name}
        />
        {askForZone ? (
          <ZoneField timeZones={timeZones} error={state?.errors.timeZone} />
        ) : (
          <input type="hidden" name="timeZone" value={browserZone ?? ''} />
        )}
      </div>
      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={pending}>
          Continue
        </Button>
      </div>
    </form>
  );
}

function ZoneField({
  timeZones,
  error,
}: {
  readonly timeZones: readonly TimeZoneOption[];
  readonly error: string | undefined;
}) {
  const id = useId();
  const [zone, setZone] = useState('');
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        Time zone
      </label>
      <div className={styles.selectWrap}>
        <select
          id={id}
          name="timeZone"
          required
          value={zone}
          onChange={(event) => {
            setZone(event.target.value);
          }}
          aria-describedby={`${id}-hint`}
          aria-invalid={error ? true : undefined}
          className={styles.select}
        >
          <option value="" disabled>
            Choose your time zone
          </option>
          {timeZones.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" className={styles.selectIcon} />
      </div>
      <p id={`${id}-hint`} className={styles.hint}>
        Your browser didn’t tell us. Kickoff times and deadlines use this.
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
