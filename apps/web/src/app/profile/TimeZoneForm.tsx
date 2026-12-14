'use client';

import { Button, Icon } from '@kickoff/ui';
import { useActionState } from 'react';

import { saveTimeZone } from './actions.ts';
import styles from './profile.module.css';
import { useRowForm } from './useRowForm.ts';

import type { TimeZoneOption } from '../../lib/onboarding/time-zones.ts';

interface TimeZoneFormProps {
  readonly current: string;
  readonly timeZones: readonly TimeZoneOption[];
}

/**
 * A native select: 400-odd zones, and phones show their own picker for it. It sits inside its
 * settings row, so the row above gives the label and the hint.
 */
export function TimeZoneForm({ current, timeZones }: TimeZoneFormProps) {
  const [state, action, pending] = useActionState(saveTimeZone, null);
  const { formRef, close } = useRowForm(state);
  const error = state !== null && 'error' in state ? state.error : undefined;
  return (
    <form ref={formRef} action={action} className={styles.rowForm}>
      <div className={styles.field}>
        <div className={styles.selectWrap}>
          <select
            // A new key once saved, so Cancel puts back the saved zone and not the first one.
            key={current}
            name="timeZone"
            defaultValue={current}
            aria-label="Time zone"
            aria-invalid={error ? true : undefined}
            className={styles.select}
          >
            {timeZones.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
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
      <div className={styles.formActions}>
        <Button
          type="button"
          kind="outline"
          fullWidth
          disabled={pending}
          onClick={() => {
            formRef.current?.reset();
            close();
          }}
        >
          Cancel
        </Button>
        <Button type="submit" kind="secondary" fullWidth loading={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}
