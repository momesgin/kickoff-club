'use client';

import { Button, Notice, TextField } from '@kickoff/ui';
import { useActionState } from 'react';

import { maxStartingPoints } from '../../../../../../lib/pools/members.ts';
import manage from '../../manage.module.css';
import styles from '../import.module.css';

import type { ReviewName } from '../../../../../../lib/import/review.ts';
import type { SaveImportState } from '../actions.ts';

/**
 * One row per name: who it is and their starting points, both open to change before saving. A
 * problem comes back from the server action and shows above the button, with every choice kept.
 */
export function ReviewForm({
  names,
  save,
  totals,
  saveAction,
}: {
  readonly names: readonly ReviewName[];
  readonly save: string;
  /** The points are everyone's totals now, not their starting points (#671). */
  readonly totals: boolean;
  readonly saveAction: (state: SaveImportState, form: FormData) => Promise<SaveImportState>;
}) {
  const [state, action, pending] = useActionState(saveAction, null);
  return (
    <form action={action} className={manage.section}>
      <h3 className={manage.overline}>
        {totals ? 'Name → player and total' : 'Name → player and starting points'}
      </h3>
      <ul className={manage.list}>
        {names.map((name) => (
          <li key={name.key} className={styles.nameRow}>
            <label htmlFor={name.field} className={styles.nameText}>
              <span className={styles.nameWritten} dir="auto">
                {name.written}
              </span>
              <span className={manage.note}>{name.detail}</span>
            </label>
            <select
              id={name.field}
              name={name.field}
              defaultValue={name.chosen}
              className={styles.select}
            >
              {name.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <TextField
              label={`${totals ? 'Total' : 'Starting points'} for ${name.written}`}
              name={name.pointsField}
              type="number"
              inputMode="numeric"
              min={0}
              max={maxStartingPoints}
              step={1}
              defaultValue={name.points}
              required
            />
          </li>
        ))}
      </ul>
      <p className={manage.note}>
        {totals
          ? 'This becomes each player’s total now, with the points from their picks in the app included.'
          : 'Starting points are each player’s total before this league starts on the app.'}{' '}
        Players who haven’t joined yet get a row on the table. When they join, you can merge them in
        Manage › Members and they keep their points.
      </p>
      {state !== null && (
        <Notice kind="danger" live>
          {state.error}
        </Notice>
      )}
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        {save}
      </Button>
    </form>
  );
}
