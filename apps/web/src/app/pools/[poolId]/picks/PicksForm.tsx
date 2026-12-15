'use client';

import { createTlockTimelock, QUICKNET, sealPick } from '@kickoff/core';
import { Divider, MatchRow, Notice, SubmitBar } from '@kickoff/ui';
import { Fragment, useState, useTransition } from 'react';

import { InstallBanner } from '../../../_install/InstallBanner.tsx';
import { dismissSealedNotice, submitSealedPicks } from './actions.ts';
import styles from './picks.module.css';
import { useLocalPicks } from './use-local-picks.ts';

import type { KickoffGroup } from '../../../../lib/picks/view.ts';
import type { SubmitPicksState } from './actions.ts';
import type { Side } from '@kickoff/core';
import type { ReactNode } from 'react';

export interface PicksFormProps {
  readonly membershipId: string;
  readonly roundId: string;
  /** "Matchweek 15": the heading above the list, and the submit bar's title. */
  readonly title: string;
  /** "Locks in 1d 16h" or "Locked at 12:30 Sat". */
  readonly deadlineLabel: string;
  /** ISO time of the deadline: picks are sealed to the drand round at this moment. */
  readonly deadline: string;
  readonly locked: boolean;
  readonly format: 'home-away' | 'home-draw-away';
  readonly groups: readonly KickoffGroup[];
  /** Matches the server holds a sealed pick for (from any device). */
  readonly sealedMatchIds: readonly string[];
  /** Picks revealed after the deadline, by match id. */
  readonly revealed: Readonly<Record<string, Side>>;
  readonly showSealedNotice: boolean;
  /** The tab bar: it sits under the submit bar so the two stay in view as one block. */
  readonly nav?: ReactNode;
}

const RESULT_MESSAGES: Record<Exclude<SubmitPicksState['status'], 'saved'>, string> = {
  locked: 'The deadline has passed, so these picks weren’t saved.',
  'rate-limited': 'That was a lot of tries in a row. Wait a minute, then submit again.',
  invalid: 'Your picks couldn’t be saved. Reload the page and try again.',
  'signed-out': 'You were signed out. Sign in again, then submit your picks.',
};

/**
 * The My picks list and its submit bar. Picks are sealed here, in the browser, before they're
 * sent; the server only ever receives ciphertext. A copy stays on this device so the page can
 * show your picks again.
 */
export function PicksForm(props: PicksFormProps) {
  const { membershipId, roundId, groups, locked, revealed } = props;
  const [picks, setPicks] = useLocalPicks(membershipId, roundId);
  // What this device last saved. Picks saved before this copy existed count as changed, so the
  // button stays on until they're saved once more.
  const [sent, setSent] = useLocalPicks(membershipId, roundId, 'sent');
  const [sealedIds, setSealedIds] = useState(() => new Set(props.sealedMatchIds));
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'danger'; text: string } | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(props.showSealedNotice);
  const [submitting, startSubmit] = useTransition();

  const pickable = groups.flatMap((g) => g.matches).filter((m) => m.pickable);
  const picked = pickable.filter((m) => picks[m.id] !== undefined || sealedIds.has(m.id)).length;
  // A pick on this device that differs from the one it last saved.
  const changed = pickable.some((m) => picks[m.id] !== undefined && picks[m.id] !== sent[m.id]);

  const choose = (matchId: string, side: Side) => {
    setPicks({ ...picks, [matchId]: side });
    setFeedback(null);
  };

  const submit = () => {
    const toSend = pickable.flatMap((m) => {
      const side = picks[m.id];
      return side === undefined ? [] : [{ matchId: m.id, side }];
    });
    if (toSend.length === 0) return;
    startSubmit(async () => {
      try {
        const timelock = createTlockTimelock();
        const deadline = new Date(props.deadline);
        const sealed = await Promise.all(
          toSend.map(async ({ matchId, side }) => ({
            matchId,
            ciphertext: (
              await sealPick(timelock, QUICKNET, { membershipId, matchId, side }, deadline)
            ).ciphertext,
          })),
        );
        const result = await submitSealedPicks({ membershipId, roundId, picks: sealed });
        if (result.status === 'saved') {
          setSealedIds((current) => new Set([...current, ...toSend.map((p) => p.matchId)]));
          setSent({ ...sent, ...Object.fromEntries(toSend.map((p) => [p.matchId, p.side])) });
          setFeedback({
            kind: 'info',
            text: 'Saved and sealed. You can change your picks until the deadline.',
          });
        } else {
          setFeedback({ kind: 'danger', text: RESULT_MESSAGES[result.status] });
        }
      } catch {
        setFeedback({
          kind: 'danger',
          text: 'Your picks couldn’t be sent. Check your connection and try again. They’re still on this device.',
        });
      }
    });
  };

  const noteFor = (matchId: string, status: string): ReactNode => {
    if (status === 'postponed') return 'New date to be confirmed. Your pick stays if it has one.';
    if (status === 'cancelled') return 'Cancelled. It doesn’t count for anyone.';
    const onServer = sealedIds.has(matchId);
    if (locked) return onServer ? 'Locked. Your pick is sealed until kickoff.' : 'Locked. No pick.';
    if (onServer && picks[matchId] === undefined)
      return 'Picked on another device. Sealed until kickoff.';
    return undefined;
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {noticeOpen && (
        <Notice
          className={styles.notice}
          kind="info"
          onDismiss={() => {
            setNoticeOpen(false);
            void dismissSealedNotice();
          }}
        >
          Your picks are encrypted on this device before they’re sent. Nobody can read them, not
          even the pool admin, until the first kickoff. Until then, only this device can show them.
        </Notice>
      )}
      {feedback && (
        <Notice className={styles.notice} kind={feedback.kind} live>
          {feedback.text}
        </Notice>
      )}
      <div className={styles.list}>
        <h2 className={styles.roundTitle}>{props.title}</h2>
        {groups.map((group) => (
          <Fragment key={group.label}>
            <Divider label={group.label} as="h3" />
            {group.matches.map((match) => (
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
                note={noteFor(match.id, match.status)}
                value={picks[match.id] ?? revealed[match.id] ?? null}
                onChange={(side) => {
                  choose(match.id, side);
                }}
              />
            ))}
          </Fragment>
        ))}
      </div>
      <div className={styles.footer}>
        {/* Once the player has sealed picks, they have used the app and may want it again next
            round (#145). */}
        {sealedIds.size > 0 && <InstallBanner className={styles.install} />}
        <SubmitBar
          className={styles.submitBar}
          title={props.title}
          deadline={props.deadlineLabel}
          picked={picked}
          total={pickable.length}
          locked={locked}
          submitting={submitting}
          submitLabel={sealedIds.size > 0 ? 'Update picks' : 'Submit picks'}
          // Nothing to update until a pick changes.
          submitDisabled={sealedIds.size > 0 && !changed}
        />
        {props.nav}
      </div>
    </form>
  );
}
