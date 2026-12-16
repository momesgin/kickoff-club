'use client';

import { Button, Divider, MatchRow, Notice, SubmitBar } from '@kickoff/ui';
import { Fragment, useState } from 'react';

import { InstallBanner } from '../_install/InstallBanner.tsx';
import styles from './picks.module.css';
import { useAutoSave } from './use-auto-save.ts';
import { useLocalPicks } from './use-local-picks.ts';

import type { KickoffGroup } from '../../lib/picks/view.ts';
import type { SavePhase } from './use-auto-save.ts';
import type { Side } from '@kickoff/core';
import type { ReactNode } from 'react';

export interface PicksFormProps {
  readonly userId: string;
  readonly membershipId: string;
  readonly roundId: string;
  /** "Matchweek 15": the heading above the list, and the bar's title. */
  readonly title: string;
  /** "Locks in 1d 16h" or "Locked at 12:30 Sat". */
  readonly deadlineLabel: string;
  /** ISO time of the deadline: picks are sealed to the drand round at this moment. */
  readonly deadline: string;
  readonly locked: boolean;
  readonly format: 'home-away' | 'home-draw-away';
  /** Every league the picks count in, A to Z: one pick counts in all of them (#446). */
  readonly leagueNames?: readonly string[];
  /**
   * With three buttons, the player's home-or-away pools, where a Draw pick counts as Away (#445).
   */
  readonly drawAsAwayPools?: readonly string[];
  /**
   * Picks saved before the player joined a home-draw-away pool, so Draw wasn't a choice then.
   * The player is asked to check them while they read Away (#445).
   */
  readonly checkMatchIds?: readonly string[];
  readonly groups: readonly KickoffGroup[];
  /** Matches the server holds a sealed pick for (from any device). */
  readonly sealedMatchIds: readonly string[];
  /** Picks revealed after the deadline, by match id. */
  readonly revealed: Readonly<Record<string, Side>>;
  /** The tab bar: it sits under the bar so the two stay in view as one block. */
  readonly nav?: ReactNode;
}

const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

/** "A", "A and B", "A, B and C". */
const listNames = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

type Tone = 'default' | 'warning' | 'danger';

/** The bar's line under the title, and its colour. */
const barDetail = (
  phase: SavePhase,
  {
    notSaved,
    changesOnly,
    held,
    deadlineLabel,
  }: {
    notSaved: number;
    changesOnly: boolean;
    held: number;
    deadlineLabel: string;
  },
): { text: string; tone: Tone } => {
  if (phase.name === 'locked') return { text: 'Locked at the deadline', tone: 'default' };
  if (notSaved > 0) {
    if (phase.name === 'retry' && !phase.quiet)
      return { text: `${plural(notSaved, 'pick', 'picks')} not saved yet`, tone: 'warning' };
    if (phase.name === 'failed' || phase.name === 'stopped')
      return { text: `${plural(notSaved, 'pick', 'picks')} not saved`, tone: 'danger' };
    return { text: changesOnly ? 'Saving your change…' : 'Saving…', tone: 'default' };
  }
  return { text: held > 0 ? `Saved · ${deadlineLabel}` : deadlineLabel, tone: 'default' };
};

/**
 * The My picks list and its bar. Each pick saves on its own a moment after it's made; there is
 * no Submit button. A copy stays on this device so the page can show your picks again.
 */
export function PicksForm(props: PicksFormProps) {
  const { userId, membershipId, roundId, groups, revealed } = props;
  const [picks, setPicks] = useLocalPicks(userId, roundId);
  // What this device last saved. Picks saved before this copy existed count as changed, so they
  // are saved once more.
  const [sent, setSent] = useLocalPicks(userId, roundId, 'sent');
  // Matches picked again since the page loaded: they no longer need checking.
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set());
  const pickable = groups.flatMap((g) => g.matches).filter((m) => m.pickable);
  const { phase, locked, held, pendingIds, retry, resume } = useAutoSave({
    userId,
    membershipId,
    roundId,
    deadline: props.deadline,
    locked: props.locked,
    matchIds: pickable.map((m) => m.id),
    picks,
    sent,
    setSent,
    heldMatchIds: props.sealedMatchIds,
  });

  const picked = pickable.filter((m) => picks[m.id] !== undefined || held.has(m.id)).length;
  const saved = pickable.filter((m) => held.has(m.id) && !pendingIds.has(m.id)).length;
  const allSaved = pendingIds.size === 0 && pickable.every((m) => held.has(m.id));
  const notSaved = [...pendingIds];
  const detail = barDetail(phase, {
    notSaved: notSaved.length,
    changesOnly: notSaved.every((id) => held.has(id)),
    held: held.size,
    deadlineLabel: props.deadlineLabel,
  });

  const choose = (matchId: string, side: Side) => {
    setPicks({ ...picks, [matchId]: side });
    setChecked(new Set(checked).add(matchId));
    resume();
  };

  const noteFor = (
    matchId: string,
    status: string,
  ): { text: ReactNode; tone?: 'warning' | 'danger' } | undefined => {
    if (status === 'postponed')
      return { text: 'New date to be confirmed. Your pick stays if it has one.' };
    if (status === 'cancelled') return { text: 'Cancelled. It doesn’t count for anyone.' };
    const onServer = held.has(matchId);
    if (pendingIds.has(matchId)) {
      if (locked)
        return {
          text: onServer
            ? 'Locked. Your change wasn’t saved in time.'
            : 'Locked. Not saved in time.',
          tone: 'warning',
        };
      if (phase.name === 'retry' && !phase.quiet)
        return { text: 'Not saved yet. Trying again.', tone: 'warning' };
      if (phase.name === 'failed' || phase.name === 'stopped')
        return { text: 'Not saved yet.', tone: 'danger' };
      return undefined;
    }
    if (locked)
      return { text: onServer ? 'Locked. Your pick is sealed until kickoff.' : 'Locked. No pick.' };
    if (
      onServer &&
      props.checkMatchIds?.includes(matchId) &&
      !checked.has(matchId) &&
      (picks[matchId] ?? 'away') === 'away'
    )
      return {
        text: 'You picked this before Draw was a choice. Check your pick.',
        tone: 'warning',
      };
    if (onServer && picks[matchId] === undefined)
      return { text: 'Picked on another device. Sealed until kickoff.' };
    return undefined;
  };

  let notice: ReactNode = null;
  if (phase.name === 'failed' && notSaved.length > 0) {
    notice = (
      <Notice className={styles.notice} kind="danger" live>
        <p className={styles.noticeText}>
          {notSaved.length === 1
            ? 'Your last pick isn’t saved.'
            : `Your last ${String(notSaved.length)} picks aren’t saved.`}{' '}
          Check your connection. They’re kept on this device.
        </p>
        <Button type="button" kind="outline" onClick={retry}>
          Try again
        </Button>
      </Notice>
    );
  } else if (phase.name === 'stopped' && notSaved.length > 0) {
    notice = (
      <Notice className={styles.notice} kind="danger" live>
        {phase.reason === 'signed-out'
          ? 'You were signed out. Sign in again and your picks will save. They’re kept on this device.'
          : 'Your picks couldn’t be saved. Reload the page and try again.'}
      </Notice>
    );
  } else if (phase.name === 'locked' && notSaved.length > 0) {
    const changes = notSaved.filter((id) => held.has(id)).length;
    const lost = notSaved.length - changes;
    const parts = [
      lost > 0 &&
        `The deadline passed before ${plural(lost, 'pick was', 'picks were')} saved, so ${lost === 1 ? 'it doesn’t' : 'they don’t'} count.`,
      changes > 0 &&
        `The deadline passed before ${plural(changes, 'change was', 'changes were')} saved, so your earlier ${changes === 1 ? 'pick stands' : 'picks stand'}.`,
      saved === 1 && 'Your other pick is in.',
      saved > 1 && `Your other ${String(saved)} picks are in.`,
    ];
    notice = (
      <Notice className={styles.notice} kind="warning" live>
        {parts.filter(Boolean).join(' ')}
      </Notice>
    );
  }

  const drawAsAway = props.format === 'home-draw-away' ? (props.drawAsAwayPools ?? []) : [];

  return (
    <div className={styles.form}>
      {notice}
      {(props.leagueNames?.length ?? 0) > 0 && (
        <p className={styles.countsIn} dir="auto">
          Your picks count in {listNames(props.leagueNames ?? [])}.
        </p>
      )}
      {drawAsAway.length > 0 && (
        <Notice className={styles.notice} icon="info">
          In {listNames(drawAsAway)}, a Draw pick counts as Away.
        </Notice>
      )}
      <div className={styles.list}>
        <h2 className={styles.roundTitle}>{props.title}</h2>
        {groups.map((group) => (
          <Fragment key={group.label}>
            <Divider label={group.label} as="h3" />
            {group.matches.map((match) => {
              const note = noteFor(match.id, match.status);
              return (
                <MatchRow
                  key={match.id}
                  name={`pick-${match.id}`}
                  home={match.home}
                  away={match.away}
                  format={props.format}
                  status={
                    match.status === 'postponed' || match.status === 'cancelled'
                      ? 'postponed'
                      : locked
                        ? 'locked'
                        : 'open'
                  }
                  statusLabel={match.status === 'cancelled' ? 'Cancelled' : undefined}
                  note={note?.text}
                  noteTone={note?.tone}
                  value={picks[match.id] ?? revealed[match.id] ?? null}
                  onChange={(side) => {
                    choose(match.id, side);
                  }}
                />
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className={styles.footer}>
        {/* Once the player has saved picks, they have used the app and may want it again next
            round (#145). */}
        {held.size > 0 && <InstallBanner className={styles.install} />}
        <SubmitBar
          className={styles.submitBar}
          title={props.title}
          detail={detail.text}
          tone={detail.tone}
          picked={picked}
          saved={saved}
          total={pickable.length}
          allSaved={allSaved}
          locked={locked}
        />
        {props.nav}
      </div>
    </div>
  );
}
