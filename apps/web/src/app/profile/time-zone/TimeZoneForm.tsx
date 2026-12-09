'use client';

import { Button } from '@kickoff/ui';
import { useActionState } from 'react';

import { saveTimeZone } from '../actions.ts';
import styles from '../profile.module.css';

import type { TimeZoneOption } from '../../../lib/onboarding/time-zones.ts';

interface TimeZoneFormProps {
  readonly current: string;
  readonly timeZones: readonly TimeZoneOption[];
}

/** A native select: 400-odd zones, and phones show their own picker for it. */
export function TimeZoneForm({ current, timeZones }: TimeZoneFormProps) {
  const [state, action, pending] = useActionState(saveTimeZone, null);
  return (
    <form action={action} className={styles.form}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="timeZone">
          Time zone
        </label>
        <select
          id="timeZone"
          name="timeZone"
          defaultValue={current}
          aria-describedby="zone-hint"
          aria-invalid={state ? true : undefined}
          className={styles.select}
        >
          {timeZones.map((zone) => (
            <option key={zone.value} value={zone.value}>
              {zone.label}
            </option>
          ))}
        </select>
        <p id="zone-hint" className={styles.hint}>
          Kickoff times, deadlines and reminders use this.
        </p>
        {state && (
          <p className={styles.error} role="alert">
            {state.error}
          </p>
        )}
      </div>
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Save
      </Button>
    </form>
  );
}
