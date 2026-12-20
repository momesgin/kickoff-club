'use client';

import { tapForScore } from '@kickoff/core';
import { Button, Divider, MatchRow, Notice, SubmitBar } from '@kickoff/ui';
import { Fragment, useState } from 'react';

import { fullScore } from '../../lib/picks/local-copy.ts';
import { InstallBanner } from '../_install/InstallBanner.tsx';
import styles from './picks.module.css';
import { useAutoSave } from './use-auto-save.ts';
import { useLocalPicks } from './use-local-picks.ts';

import type { TypedScore } from '../../lib/picks/local-copy.ts';
import type { KickoffGroup } from '../../lib/picks/view.ts';
import type { SavePhase } from './use-auto-save.ts';
import type { Score, Tap } from '@kickoff/core';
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
  /** Every league the picks count in, A to Z: one pick counts in all of them (#446). */
  readonly leagueNames?: readonly string[];
  /** The player's home/away leagues, which read only the Home or Away tap (#467). */
  readonly tapLeagueNames: readonly string[];
  /** The player's score leagues, which read only the typed score. */
  readonly scoreLeagueNames: readonly string[];
  readonly groups: readonly KickoffGroup[];
  /** Matches the server holds a sealed tap for (from any device). */
  readonly heldTapMatchIds: readonly string[];
  /** Matches the server holds a sealed score for (from any device). */
  readonly heldScoreMatchIds: readonly string[];
  /** Picks revealed after the deadline, by match id. */
  readonly revealed: Readonly<Record<string, { tap: Tap | null; score: Score | null }>>;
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
 *
 * Players in a home/away league tap Home or Away; players in a score league type the score; a
 * player in both does both, and the two never change each other (#468). The first full score
 * typed for a match with no tap fills the tap once.
 */
export function PicksForm(props: PicksFormProps) {
  const { userId, membershipId, roundId, groups, revealed } = props;
  const taps = props.tapLeagueNames.length > 0;
  const scores = props.scoreLeagueNames.length > 0;
  const [picks, setPicks] = useLocalPicks(userId, roundId);
  // What this device last saved. Picks saved before this copy existed count as changed, so they
  // are saved once more.
  const [sent, setSent] = useLocalPicks(userId, roundId, 'sent');
  // Matches whose tap was filled in from the score on this page, to say so under the match.
  const [filled, setFilled] = useState<ReadonlySet<string>>(() => new Set());
  const pickable = groups.flatMap((g) => g.matches).filter((m) => m.pickable);
  const { phase, locked, heldTaps, heldScores, pendingIds, retry, resume } = useAutoSave({
    userId,
    membershipId,
    roundId,
    deadline: props.deadline,
    locked: props.locked,
    matchIds: pickable.map((m) => m.id),
    taps,
    scores,
    picks,
    sent,
    setSent,
    heldTapMatchIds: props.heldTapMatchIds,
    heldScoreMatchIds: props.heldScoreMatchIds,
  });

  /** The server holds a part of this match's pick that one of the player's leagues reads. */
  const held = (matchId: string) =>
    (taps && heldTaps.has(matchId)) || (scores && heldScores.has(matchId));
  /** The server holds every part the player's leagues read. */
  const complete = (matchId: string) =>
    (!taps || heldTaps.has(matchId)) && (!scores || heldScores.has(matchId));
  const tapPicked = (matchId: string) => picks[matchId]?.tap !== undefined || heldTaps.has(matchId);
  const scorePicked = (matchId: string) =>
    fullScore(picks[matchId]?.score) !== null || heldScores.has(matchId);

  const tapCount = pickable.filter((m) => tapPicked(m.id)).length;
  const scoreCount = pickable.filter((m) => scorePicked(m.id)).length;
  const picked = taps ? tapCount : scoreCount;
  const saved = pickable.filter((m) => complete(m.id) && !pendingIds.has(m.id)).length;
  const allSaved = pendingIds.size === 0 && pickable.every((m) => complete(m.id));
  const notSaved = [...pendingIds];
  const heldCount = pickable.filter((m) => held(m.id)).length;
  const detail = barDetail(phase, {
    notSaved: notSaved.length,
    changesOnly: notSaved.every((id) => held(id)),
    held: heldCount,
    deadlineLabel: props.deadlineLabel,
  });
  const [onlyTapLeague] = props.tapLeagueNames;
  const [onlyScoreLeague] = props.scoreLeagueNames;
  const counts =
    taps && scores
      ? [
          {
            label:
              props.tapLeagueNames.length === 1 && onlyTapLeague ? onlyTapLeague : 'Home or Away',
            picked: tapCount,
          },
          {
            label:
              props.scoreLeagueNames.length === 1 && onlyScoreLeague
                ? `${onlyScoreLeague} scores`
                : 'Scores',
            picked: scoreCount,
          },
        ]
      : undefined;

  const chooseTap = (matchId: string, tap: Tap) => {
    setPicks({ ...picks, [matchId]: { ...picks[matchId], tap } });
    const rest = new Set(filled);
    rest.delete(matchId);
    setFilled(rest);
    resume();
  };

  const typeScore = (matchId: string, score: TypedScore) => {
    const current = picks[matchId];
    const empty = score.home === null && score.away === null;
    const next: { tap?: Tap; score?: TypedScore } = { ...current };
    if (empty) delete next.score;
    else next.score = score;
    // The first full score fills an empty tap, once (a draw fills Away). After that the tap and
    // the score never change each other.
    const full = fullScore(score);
    if (taps && full !== null && current?.tap === undefined && !heldTaps.has(matchId)) {
      next.tap = tapForScore(full);
      setFilled(new Set(filled).add(matchId));
    }
    setPicks({ ...picks, [matchId]: next });
    resume();
  };

  const noteFor = (
    matchId: string,
    status: string,
  ): { text: ReactNode; tone?: 'warning' | 'danger' } | undefined => {
    if (status === 'postponed')
      return { text: 'New date to be confirmed. Your pick stays if it has one.' };
    if (status === 'cancelled') return { text: 'Cancelled. It doesn’t count for anyone.' };
    const onServer = held(matchId);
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
    }
    if (locked)
      return { text: onServer ? 'Locked. Your pick is sealed until kickoff.' : 'Locked. No pick.' };
    const pick = picks[matchId];
    if (scores && pick?.score !== undefined && fullScore(pick.score) === null)
      return { text: 'Type both numbers to save your score.' };
    if (filled.has(matchId) && pick?.tap !== undefined)
      return { text: `${pick.tap === 'home' ? 'Home' : 'Away'} filled in from your score.` };
    if (pendingIds.has(matchId)) return undefined;
    const elsewhere =
      (taps && heldTaps.has(matchId) && pick?.tap === undefined) ||
      (scores && heldScores.has(matchId) && fullScore(pick?.score) === null);
    if (elsewhere) return { text: 'Picked on another device. Sealed until kickoff.' };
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
    const changes = notSaved.filter((id) => held(id)).length;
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

  return (
    <div className={styles.form}>
      {notice}
      {(props.leagueNames?.length ?? 0) > 0 && (
        <p className={styles.countsIn} dir="auto">
          Your picks count in {listNames(props.leagueNames ?? [])}.
        </p>
      )}
      {taps && scores && (
        <Notice className={styles.notice} icon="info">
          {listNames(props.tapLeagueNames)}: just tap Home or Away. Scores count for{' '}
          {listNames(props.scoreLeagueNames)}.
        </Notice>
      )}
      <div className={styles.list}>
        <h2 className={styles.roundTitle}>{props.title}</h2>
        {groups.map((group) => (
          <Fragment key={group.label}>
            <Divider label={group.label} as="h3" />
            {group.matches.map((match) => {
              const note = noteFor(match.id, match.status);
              const pick = picks[match.id];
              const open = revealed[match.id];
              return (
                <MatchRow
                  key={match.id}
                  name={`pick-${match.id}`}
                  home={match.home}
                  away={match.away}
                  taps={taps}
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
                  value={pick?.tap ?? open?.tap ?? null}
                  onChange={(side) => {
                    // A home/away row offers no Draw.
                    if (side !== 'draw') chooseTap(match.id, side);
                  }}
                  score={
                    scores ? (pick?.score ?? open?.score ?? { home: null, away: null }) : undefined
                  }
                  onScoreChange={(score) => {
                    typeScore(match.id, score);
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
        {heldCount > 0 && <InstallBanner className={styles.install} />}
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
          counts={counts}
        />
        {props.nav}
      </div>
    </div>
  );
}
