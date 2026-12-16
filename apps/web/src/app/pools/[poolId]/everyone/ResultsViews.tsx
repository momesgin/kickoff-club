'use client';

import { SegmentedControl } from '@kickoff/ui';
import { useState } from 'react';

import styles from '../../../results/results.module.css';

import type { ReactNode } from 'react';

type View = 'matches' | 'everyone';

const views = [
  { value: 'matches', label: 'Matches' },
  { value: 'everyone', label: 'Everyone’s picks' },
] as const;

export interface ResultsViewsProps {
  readonly stats: ReactNode;
  readonly matches: ReactNode;
  /** Everyone's picks, once the round's picks are open. */
  readonly everyone?: ReactNode;
}

/**
 * Results' two views. Phones switch between the matches and everyone's picks; wide screens have
 * room for both, one under the other, as in the desktop design.
 */
export function ResultsViews({ stats, matches, everyone }: ResultsViewsProps) {
  const [view, setView] = useState<View>('matches');
  const showing = everyone === undefined ? 'matches' : view;
  const onPhone = (shown: boolean) => (shown ? undefined : styles.phoneHidden);

  return (
    <div className={styles.columns}>
      {everyone !== undefined && (
        <SegmentedControl
          className={styles.viewSwitch}
          legend="Show"
          options={views}
          value={view}
          onChange={setView}
        />
      )}
      <div className={[styles.stats, onPhone(showing === 'matches')].filter(Boolean).join(' ')}>
        {stats}
      </div>
      <div className={[styles.results, onPhone(showing === 'matches')].filter(Boolean).join(' ')}>
        {matches}
      </div>
      {everyone !== undefined && (
        <div
          className={[styles.everyone, onPhone(showing === 'everyone')].filter(Boolean).join(' ')}
        >
          {everyone}
        </div>
      )}
    </div>
  );
}
