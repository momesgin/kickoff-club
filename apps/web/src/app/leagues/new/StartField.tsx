'use client';

import { ChoiceCards, Icon, Notice, Sheet, SheetItem } from '@kickoff/ui';
import { useRef, useState } from 'react';

import styles from './create.module.css';

import type { StartChoices, StartOption } from '../../../lib/pools/start.ts';
import type { ChoiceOption } from '@kickoff/ui';

/** `season`, or the number of the first round that counts. */
export type StartFrom = 'season' | number;

/** What a new league starts with unless the admin changes it. */
export const defaultStart = ({ seasonStarted, next }: StartChoices): StartFrom =>
  seasonStarted && next !== undefined ? next : 'season';

/**
 * When a new league starts: from a round that is still open, or the whole season. Once the season
 * is under way the round comes first, because a whole-season league then takes no points from
 * outside the app: its first round has already locked.
 */
export function StartField({
  choices,
  roundLabel,
  value,
  onChange,
}: {
  readonly choices: StartChoices;
  /** "Matchweek". */
  readonly roundLabel: string;
  readonly value: StartFrom;
  readonly onChange: (value: StartFrom) => void;
}) {
  const { seasonStarted, rounds, next } = choices;
  // Kept while Whole season is chosen, so going back finds the same round.
  const [picked, setPicked] = useState(value === 'season' ? next : value);
  const round = rounds.find(({ number }) => number === picked);
  const label = roundLabel.toLocaleLowerCase('en-GB');

  const fromRound: ChoiceOption<'round' | 'season'> | undefined = round && {
    value: 'round',
    label: `From a ${label}`,
    description: `Earlier ${label}s don’t count.`,
    children: (
      <RoundPicker
        rounds={rounds}
        round={round}
        roundLabel={roundLabel}
        onPick={(number) => {
          setPicked(number);
          onChange(number);
        }}
      />
    ),
  };
  const wholeSeason: ChoiceOption<'round' | 'season'> = {
    value: 'season',
    label: 'Whole season',
    description: seasonStarted
      ? `Also counts score picks already made in the app. ${roundLabel}s without picks score 0.`
      : `Every ${label} counts.`,
  };
  const options = seasonStarted ? [fromRound, wholeSeason] : [wholeSeason, fromRound];

  return (
    <>
      <ChoiceCards
        legend="When it starts"
        options={options.filter((option) => option !== undefined)}
        value={value === 'season' ? 'season' : 'round'}
        onChange={(choice) => {
          onChange(choice === 'season' || round === undefined ? 'season' : round.number);
        }}
      />
      {seasonStarted && value === 'season' && (
        <Notice kind="warning" icon="info">
          You can’t add points from outside the app, because {roundLabel} 1 has already locked.
          {round && ` To bring an old table, start from a ${label}.`}
        </Notice>
      )}
      {seasonStarted && value !== 'season' && round?.takesPoints && (
        <Notice kind="info" icon="info">
          Did your league start somewhere else? Add each player’s points so far in Manage, until{' '}
          {roundLabel} {round.number} locks.
        </Notice>
      )}
    </>
  );
}

/** The chosen round as a button, and the list of open rounds it opens. */
function RoundPicker({
  rounds,
  round,
  roundLabel,
  onPick,
}: {
  readonly rounds: readonly StartOption[];
  readonly round: StartOption;
  readonly roundLabel: string;
  readonly onPick: (number: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const name = ({ number }: StartOption) => `${roundLabel} ${String(number)}`;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.startButton}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        <span className={styles.startText}>
          <span className={styles.startRound}>{name(round)}</span>
          <span className={styles.lede}>Picks lock {round.locksAt}</span>
        </span>
        <Icon name="chevron-down" />
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title={`Pick a ${roundLabel.toLocaleLowerCase('en-GB')}`}
        anchorRef={buttonRef}
        hideTitleWhenAnchored
      >
        {rounds.map((option) => (
          <SheetItem
            key={option.number}
            current={option.number === round.number}
            detail={`Picks lock ${option.locksAt}`}
            onClick={() => {
              onPick(option.number);
              setOpen(false);
            }}
          >
            {name(option)}
          </SheetItem>
        ))}
      </Sheet>
    </>
  );
}
