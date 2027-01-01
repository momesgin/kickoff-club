'use client';

import { Avatar, Button, Divider, Icon, TextField } from '@kickoff/ui';
import { useActionState, useId, useState } from 'react';

import { maxNameLength } from '../../lib/auth/session.ts';
import { useBrowserValue } from '../../lib/browser.ts';
import { timeZoneCity } from '../../lib/onboarding/time-zones.ts';
import { EmailOptions } from '../_shared/EmailOptions.tsx';
import { saveWelcome } from './actions.ts';
import styles from './welcome.module.css';

import type { TimeZoneOption } from '../../lib/onboarding/time-zones.ts';
import type { EmailPreferences } from '@kickoff/db';

/** The browser's time zone, or '' when it has none to give: a browser that hides it says UTC. */
const browserTimeZone = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone as string | undefined;
  return zone === undefined || zone === 'UTC' || zone === 'Etc/UTC' ? '' : zone;
};

/**
 * What a new player sets before the first page (#715): a name, the time zone and which emails to
 * get. The zone and the emails are already filled in, so a name is enough to go on.
 */
export function WelcomeForm({
  initialName,
  initialEmails,
  timeZones,
}: {
  readonly initialName: string;
  readonly initialEmails: EmailPreferences;
  readonly timeZones: readonly TimeZoneOption[];
}) {
  const [state, action, pending] = useActionState(saveWelcome, null);
  const [name, setName] = useState(initialName);
  const [emails, setEmails] = useState(initialEmails);
  const settingsId = useId();

  return (
    <form action={action} className={styles.form}>
      <div className={styles.fields}>
        <div className={styles.intro}>
          <h1 className={styles.title}>Welcome to Kickoff Club</h1>
          <p className={styles.text}>You can change all of this later in your profile.</p>
        </div>
        <div className={styles.name}>
          <span className={styles.avatar}>
            <Avatar name={name} you />
          </span>
          <TextField
            label="Your name"
            hint="Every player can see it. A first name or nickname is fine."
            name="name"
            defaultValue={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            required
            maxLength={maxNameLength}
            // The player's own first name: browsers offer it from the contact card. Not `name`,
            // which would put a full name on a table other players see (#159).
            autoComplete="given-name"
            dir="auto"
            error={state?.errors.name}
          />
        </div>
        <section className={styles.settings} aria-labelledby={settingsId}>
          <h2 id={settingsId} className={styles.sectionTitle}>
            Your settings
          </h2>
          <div className={styles.rows}>
            <EmailOptions
              emails={emails}
              onChange={(changes) => {
                setEmails((current) => ({ ...current, ...changes }));
              }}
            />
            <Divider />
            <ZoneRow timeZones={timeZones} error={state?.errors.timeZone} />
          </div>
          <input type="hidden" name="emails" value={JSON.stringify(emails)} />
        </section>
      </div>
      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={pending}>
          Continue
        </Button>
      </div>
    </form>
  );
}

/** The last row of the settings, drawn like the rows above it. */
function ZoneRow({
  timeZones,
  error,
}: {
  readonly timeZones: readonly TimeZoneOption[];
  readonly error: string | undefined;
}) {
  const id = useId();
  // The server can't know the browser's zone, so its render has none chosen.
  const browserZone = useBrowserValue<string | null>(browserTimeZone, null);
  const [chosen, setChosen] = useState<string | null>(null);
  const zone = chosen ?? browserZone ?? '';
  // Some browsers know a zone by another name than the list does (`Europe/Kyiv`, `Europe/Kiev`).
  // The server finds the one it means.
  const unlisted = zone !== '' && !timeZones.some((option) => option.value === zone);

  return (
    <div className={styles.zone}>
      <div className={styles.zoneText}>
        <label className={styles.label} htmlFor={id}>
          Time zone
        </label>
        <p id={`${id}-hint`} className={styles.hint}>
          Kickoff times, deadlines and reminders use this
        </p>
      </div>
      <div className={styles.selectWrap}>
        <select
          id={id}
          name="timeZone"
          required
          value={zone}
          onChange={(event) => {
            setChosen(event.target.value);
          }}
          aria-describedby={`${id}-hint`}
          aria-invalid={error ? true : undefined}
          className={styles.select}
        >
          <option value="" disabled>
            Choose your time zone
          </option>
          {unlisted && <option value={zone}>{timeZoneCity(zone)}</option>}
          {timeZones.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" className={styles.selectIcon} />
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
