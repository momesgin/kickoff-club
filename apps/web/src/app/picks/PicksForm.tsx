'use client';

import { tapForScore } from '@kickoff/core';
import { Button, Divider, MatchRow, Notice, SubmitBar } from '@kickoff/ui';
import { Fragment } from 'react';

import { kickoffHeading } from '../../lib/picks/heading.ts';
import { fullScore } from '../../lib/picks/local-copy.ts';
import { InstallBanner } from '../_install/InstallBanner.tsx';
import { DeadlineCard } from '../_pool/DeadlineCard.tsx';
import styles from './picks.module.css';
import { useAutoSave } from './use-auto-save.ts';
import { useLocalPicks } from './use-local-picks.ts';

import type { TypedScore } from '../../lib/picks/local-copy.ts';
import type { KickoffGroup } from '../../lib/picks/view.ts';
import type { SavePhase, SaveStep } from './use-auto-save.ts';
import type { Score, Tap } from '@kickoff/core';
import type { ReactNode } from 'react';

export interface PicksFormProps {
  readonly userId: string;
  readonly membershipId: string;
  readonly roundId: string;
  /** "Matchweek 15": the tracker's title, which names the list under it. */
  readonly title: string;
  /** When picks lock, in the player's time zone: "Sat 26 Dec, 12:30". */
  readonly locksAt: string;
  /** ISO time the page was made on the server, for the deadline counter's first count. */
  readonly renderedAt: string;
  /** ISO time of the deadline: picks are sealed to the drand round at this moment. */
  readonly deadline: string;
  readonly locked: boolean;
  /** The player's home/away leagues, which read Home or Away from the score (#483). */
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
  /** The tab bar: it stays in view at the foot of the page, under the install banner. */
  readonly nav?: ReactNode;
  /** More for the side panel under the tracker, on wide screens only (#555). */
  readonly aside?: ReactNode;
}

const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

/** "A", "A and B", "A, B and C". */
const listNames = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

type Tone = 'default' | 'warning' | 'danger';

/** How many matches wait for the server: picks to save, and saved picks to clear (#638). */
interface Waiting {
  readonly unsaved: number;
  readonly uncleared: number;
}

/** "1 pick not saved yet", "1 pick not cleared yet" or, for both, "1 pick not saved, 1 not cleared". */
const waitingText = ({ unsaved, uncleared }: Waiting, end: '' | ' yet') => {
  // The bar has room for one line, so the longest text goes without "yet".
  if (unsaved > 0 && uncleared > 0)
    return `${plural(unsaved, 'pick', 'picks')} not saved, ${String(uncleared)} not cleared`;
  return unsaved > 0
    ? `${plural(unsaved, 'pick', 'picks')} not saved${end}`
    : `${plural(uncleared, 'pick', 'picks')} not cleared${end}`;
};

/** The bar's line under the title, and its colour. */
const barDetail = (
  phase: SavePhase,
  {
    locked,
    waiting,
    changesOnly,
    held,
  }: {
    locked: boolean;
    waiting: Waiting;
    changesOnly: boolean;
    held: number;
  },
): { text: string; tone: Tone } => {
  if (locked) return { text: 'Locked at the deadline', tone: 'default' };
  if (waiting.unsaved + waiting.uncleared > 0) {
    if (phase.name === 'retry' && !phase.quiet)
      return { text: waitingText(waiting, ' yet'), tone: 'warning' };
    if (phase.name === 'failed' || phase.name === 'stopped')
      return { text: waitingText(waiting, ''), tone: 'danger' };
    return { text: changesOnly ? 'Saving your change…' : 'Saving…', tone: 'default' };
  }
  return { text: held > 0 ? 'Saved' : 'No picks saved yet', tone: 'default' };
};

/** What to tell the player once every try to save failed (#635, #638). */
const failedText = (step: SaveStep, { unsaved, uncleared }: Waiting) => {
  const connection =
    'Check your connection. If it’s fine, the problem is on our side, so try again in a minute.';
  if (unsaved === 0)
    return uncleared === 1
      ? `Your last pick isn’t cleared yet, so the saved one may still count. ${connection}`
      : `Your last ${String(uncleared)} picks aren’t cleared yet, so the saved ones may still count. ${connection}`;
  const one = unsaved === 1;
  const it = one ? 'it' : 'them';
  const parts = [
    one
      ? 'Your last pick isn’t saved, but it’s kept on this device.'
      : `Your last ${String(unsaved)} picks aren’t saved, but they’re kept on this device.`,
    step === 'sealing' &&
      `This device couldn’t lock ${it}. Update your browser, or make ${it} again on another device before the deadline.`,
    uncleared === 1 && 'Another pick isn’t cleared yet, so the saved one may still count.',
    uncleared > 1 &&
      `${String(uncleared)} other picks aren’t cleared yet, so the saved ones may still count.`,
    step === 'sending' && connection,
  ];
  return parts.filter(Boolean).join(' ');
};

/** What to tell the player when the server won't take anything until the page loads again. */
const stoppedText = (reason: 'signed-out' | 'invalid', { unsaved, uncleared }: Waiting) => {
  const one = uncleared === 1;
  const cleared = one ? 'The pick you cleared' : `The ${String(uncleared)} picks you cleared`;
  if (reason === 'signed-out') {
    if (unsaved === 0)
      return `You were signed out. Sign in again and your ${one ? 'pick' : 'picks'} will be cleared. Until then, the saved ${one ? 'one' : 'ones'} may still count.`;
    const kept =
      'You were signed out. Sign in again and your picks will save. They’re kept on this device.';
    return uncleared === 0 ? kept : `${kept} ${cleared} may still count until then.`;
  }
  if (unsaved === 0)
    return `Your ${one ? 'pick' : 'picks'} couldn’t be cleared, so the saved ${one ? 'one' : 'ones'} may still count. Reload the page and try again.`;
  const reload = 'Your picks couldn’t be saved. Reload the page and try again.';
  return uncleared === 0 ? reload : `${reload} ${cleared} may still count.`;
};

/**
 * The My picks list and its saved picks tracker. Each pick saves on its own a moment after it's made; there is
 * no Submit button. A copy stays on this device so the page can show your picks again.
 *
 * Every player picks the score (#483). For home/away leagues, each score also sets the Home or
 * Away tap: a home win is Home, an away win or any draw is Away. The tap is still sealed as its
 * own part, so those leagues read it as before.
 */
export function PicksForm(props: PicksFormProps) {
  const { userId, membershipId, roundId, groups, revealed } = props;
  const taps = props.tapLeagueNames.length > 0;
  const scores = props.scoreLeagueNames.length > 0;
  const [picks, setPicks] = useLocalPicks(userId, roundId);
  // What this device last saved. Picks saved before this copy existed count as changed, so they
  // are saved once more.
  const [sent, setSent] = useLocalPicks(userId, roundId, 'sent');
  const pickable = groups.flatMap((g) => g.matches).filter((m) => m.pickable);
  const { phase, locked, heldTaps, heldScores, unsavedIds, unclearedIds, retry, resume } =
    useAutoSave({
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

  /** Every match that waits for the server, to save its pick or to clear it. */
  const pendingIds = new Set([...unsavedIds, ...unclearedIds]);
  const waiting: Waiting = { unsaved: unsavedIds.size, uncleared: unclearedIds.size };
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
  const picked = scores ? scoreCount : tapCount;
  const saved = pickable.filter((m) => complete(m.id) && !pendingIds.has(m.id)).length;
  const allSaved = pendingIds.size === 0 && pickable.every((m) => complete(m.id));
  const pendingList = [...pendingIds];
  const heldCount = pickable.filter((m) => held(m.id)).length;
  const detail = barDetail(phase, {
    locked,
    waiting,
    changesOnly: pendingList.every((id) => held(id)),
    held: heldCount,
  });

  /** Takes the pick back (#484): auto-save then removes it from the server too. */
  const clearPick = (matchId: string) => {
    setPicks(Object.fromEntries(Object.entries(picks).filter(([id]) => id !== matchId)));
    resume();
  };

  const typeScore = (matchId: string, score: TypedScore) => {
    if (score.home === null && score.away === null) {
      clearPick(matchId);
      return;
    }
    const next: { tap?: Tap; score?: TypedScore } = { ...picks[matchId], score };
    // The tap always follows a full score (a draw is Away), so the two never disagree.
    const full = fullScore(score);
    if (taps && full !== null) next.tap = tapForScore(full);
    setPicks({ ...picks, [matchId]: next });
    resume();
  };

  const tapNames = listNames(props.tapLeagueNames);
  const noteFor = (
    matchId: string,
    status: string,
  ): { text: ReactNode; tone?: 'warning' | 'danger' } | { cover: string } | undefined => {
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
      const notYet = unclearedIds.has(matchId) ? 'Not cleared yet.' : 'Not saved yet.';
      if (phase.name === 'retry' && !phase.quiet)
        return { text: `${notYet} Trying again.`, tone: 'warning' };
      if (phase.name === 'failed' || phase.name === 'stopped')
        return { text: notYet, tone: 'danger' };
    }
    if (locked)
      return { text: onServer ? 'Locked. Your pick is sealed until kickoff.' : 'Locked. No pick.' };
    const pick = picks[matchId];
    if (pick?.score !== undefined && fullScore(pick.score) === null)
      return { text: 'Type both numbers to save your score.' };
    if (pendingIds.has(matchId)) return undefined;
    const elsewhere =
      (taps && heldTaps.has(matchId) && pick?.tap === undefined) ||
      (scores && heldScores.has(matchId) && fullScore(pick?.score) === null);
    if (elsewhere) {
      // With nothing to show, glass covers the card (#619). A score that does show stays in view.
      return pick?.score === undefined
        ? { cover: 'Picked on another device' }
        : { text: 'Picked on another device. Sealed until kickoff.' };
    }
    return undefined;
  };

  let notice: ReactNode = null;
  if (phase.name === 'failed' && pendingList.length > 0) {
    notice = (
      <Notice className={styles.notice} kind="danger" live>
        <p className={styles.noticeText}>{failedText(phase.step, waiting)}</p>
        <Button type="button" kind="outline" onClick={retry}>
          Try again
        </Button>
      </Notice>
    );
  } else if (phase.name === 'stopped' && pendingList.length > 0) {
    notice = (
      <Notice className={styles.notice} kind="danger" live>
        {stoppedText(phase.reason, waiting)}
      </Notice>
    );
  } else if (phase.name === 'locked' && pendingList.length > 0) {
    const changes = pendingList.filter((id) => held(id)).length;
    const lost = pendingList.length - changes;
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
      {/* The saved picks tracker stays in view at the top while the list scrolls under it. On wide
          screens it heads a side panel beside the list instead (#555). */}
      <div className={styles.side}>
        <SubmitBar
          className={styles.tracker}
          title={props.title}
          titleAs="h2"
          detail={detail.text}
          tone={detail.tone}
          picked={picked}
          saved={saved}
          total={pickable.length}
          allSaved={allSaved}
          locked={locked}
        />
        {props.aside !== undefined && <div className={styles.sideMore}>{props.aside}</div>}
      </div>
      {/* How long until picks lock, big (#575). It scrolls away with the page; once picks lock
          the tracker says so instead. */}
      {!locked && (
        <DeadlineCard
          className={styles.deadline}
          label={`${props.title} deadline`}
          meta={`Picks lock ${props.locksAt}`}
          deadline={props.deadline}
          renderedAt={props.renderedAt}
        />
      )}
      <div className={styles.column}>
        {notice}
        {taps && (
          <Notice
            className={[styles.notice, props.aside !== undefined && styles.tapNote]
              .filter(Boolean)
              .join(' ')}
            icon="info"
          >
            {tapNames} reads Home or Away from your score. Home is the team on the left, and a draw
            counts as Away.
          </Notice>
        )}
        <div className={styles.list}>
          {groups.map((group, index) => (
            <Fragment key={group.label}>
              <Divider label={kickoffHeading(group.label, groups[index - 1]?.label)} as="h3" />
              {group.matches.map((match) => {
                const info = noteFor(match.id, match.status);
                const cover = info && 'cover' in info ? info.cover : undefined;
                const note = info && 'text' in info ? info : undefined;
                const pick = picks[match.id];
                const open = revealed[match.id];
                return (
                  <MatchRow
                    key={match.id}
                    name={`pick-${match.id}`}
                    home={match.home}
                    away={match.away}
                    taps={false}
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
                    cover={cover}
                    score={pick?.score ?? open?.score ?? { home: null, away: null }}
                    onScoreChange={(score) => {
                      typeScore(match.id, score);
                    }}
                    onClear={() => {
                      clearPick(match.id);
                    }}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <div className={styles.footer}>
        {/* Once the player has saved picks, they have used the app and may want it again next
            round (#145). */}
        {heldCount > 0 && <InstallBanner className={styles.install} />}
        {props.nav}
      </div>
    </div>
  );
}
