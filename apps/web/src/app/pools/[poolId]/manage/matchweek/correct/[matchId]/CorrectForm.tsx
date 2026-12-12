'use client';

import { Button, Notice, SegmentedControl, Stepper, TextField } from '@kickoff/ui';
import { useActionState, useState } from 'react';

import {
  maxCorrectionScore,
  maxReasonLength,
  outcomeWords,
} from '../../../../../../../lib/pools/corrections.ts';
import styles from '../../../manage.module.css';
import { correctResult, revertToFeed, type CorrectionResult } from './actions.ts';

import type { CorrectionKind } from '@kickoff/db';

export interface CorrectFormProps {
  readonly poolId: string;
  readonly matchId: string;
  readonly home: string;
  readonly away: string;
  /** The feed's score, if it has one. */
  readonly feed: { readonly home: number; readonly away: number } | null;
  /** The pool's correction now, if there is one. */
  readonly current: {
    readonly kind: CorrectionKind;
    readonly home: number | null;
    readonly away: number | null;
    readonly reason: string;
  } | null;
}

/**
 * The correct-result form (Penpot `overlay / correct-result`, #44): a corrected score, or
 * postponed, or void, and a reason that shows in the activity log.
 */
export function CorrectForm({ poolId, matchId, home, away, feed, current }: CorrectFormProps) {
  const [kind, setKind] = useState<CorrectionKind>(current?.kind ?? 'score');
  const [homeScore, setHomeScore] = useState(current?.home ?? feed?.home ?? 0);
  const [awayScore, setAwayScore] = useState(current?.away ?? feed?.away ?? 0);
  const [state, action, pending] = useActionState<CorrectionResult, FormData>(
    correctResult.bind(null, poolId, matchId),
    null,
  );
  const [revertState, revert, reverting] = useActionState<CorrectionResult>(
    revertToFeed.bind(null, poolId, matchId),
    null,
  );

  const feedWords = feed === null ? 'no result' : outcomeWords(feed.home, feed.away, home, away);
  const resultLine =
    kind === 'score'
      ? `Result: ${outcomeWords(homeScore, awayScore, home, away)} (feed: ${feedWords}).`
      : kind === 'postponed'
        ? 'Picks for this match wait until it is played.'
        : 'This match scores nothing for anyone.';

  return (
    <>
      <form action={action} className={styles.form}>
        <SegmentedControl<CorrectionKind>
          legend="What to correct"
          name="kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'score', label: 'Score' },
            { value: 'postponed', label: 'Postponed' },
            { value: 'void', label: 'Void' },
          ]}
        />
        {kind === 'score' ? (
          <div className={styles.scores}>
            <Stepper
              label={home}
              value={homeScore}
              onChange={setHomeScore}
              max={maxCorrectionScore}
            />
            <Stepper
              label={away}
              value={awayScore}
              onChange={setAwayScore}
              max={maxCorrectionScore}
            />
            <input type="hidden" name="home" value={homeScore} />
            <input type="hidden" name="away" value={awayScore} />
          </div>
        ) : null}
        <p className={styles.note}>
          {resultLine} The table updates for everyone. Picks can never be changed.
        </p>
        <TextField
          label="Reason (shown in the activity log)"
          name="reason"
          required
          maxLength={maxReasonLength}
          defaultValue={current?.reason}
          dir="auto"
          error={state?.error}
        />
        <Button type="submit" kind="primary" fullWidth loading={pending}>
          Save correction
        </Button>
      </form>
      {current ? (
        <form action={revert} className={styles.form}>
          {revertState?.error ? <Notice kind="warning">{revertState.error}</Notice> : null}
          <Button type="submit" kind="neutral" fullWidth loading={reverting}>
            Use data feed again
          </Button>
        </form>
      ) : null}
    </>
  );
}
