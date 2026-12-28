'use client';

import { createTlockTimelock, QUICKNET, sealPick } from '@kickoff/core';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fullScore } from '../../lib/picks/local-copy.ts';
import { clearSealedPicks, submitSealedPicks } from './actions.ts';

import type { LocalPick, LocalPicks } from '../../lib/picks/local-copy.ts';
import type { Score, Tap } from '@kickoff/core';

/** Wait this long after a tap, so quick changes go out as one save. */
export const SAVE_DELAY_MS = 1000;
/** Tries before a failed save stops and asks the player to try again. */
export const MAX_TRIES = 3;
/** The wait before the second try; it doubles for the third. */
export const RETRY_DELAY_MS = 2000;
/** The server allows 30 saves a minute: after that, wait it out. */
export const RATE_LIMIT_DELAY_MS = 60_000;

/** The part of a save that failed: sealing the picks in this browser, or sending them. */
export type SaveStep = 'sealing' | 'sending';

export type SavePhase =
  /** Nothing to save, or a save is waiting for the player to stop tapping. */
  | { readonly name: 'ready' }
  | { readonly name: 'saving' }
  /** The last try failed. `quiet` when the server only asked to slow down. */
  | { readonly name: 'retry'; readonly delay: number; readonly quiet: boolean }
  /** Every try failed: saving waits for the player. `step` is where the last try failed. */
  | { readonly name: 'failed'; readonly step: SaveStep }
  /** The deadline passed before every pick was saved. */
  | { readonly name: 'locked' }
  /** The server won't take these picks until the page is loaded again. */
  | { readonly name: 'stopped'; readonly reason: 'signed-out' | 'invalid' };

export interface AutoSaveInput {
  /** The sealed pick names the player, so it counts in every pool they're in (#445). */
  readonly userId: string;
  /** The pool the page is for: the server checks it's the player's. */
  readonly membershipId: string;
  readonly roundId: string;
  /** ISO time of the deadline: picks are sealed to the drand round at this moment. */
  readonly deadline: string;
  /** The page loaded after the deadline. */
  readonly locked: boolean;
  /** Matches that can still be picked. */
  readonly matchIds: readonly string[];
  /** Whether the player is in a home/away league, so their Home or Away taps are saved. */
  readonly taps: boolean;
  /** Whether the player is in a score league, so their scores are saved. */
  readonly scores: boolean;
  readonly picks: LocalPicks;
  /** What this device last saved. */
  readonly sent: LocalPicks;
  readonly setSent: (sent: LocalPicks) => void;
  /** Matches the server held a tap for when the page loaded (from any device). */
  readonly heldTapMatchIds: readonly string[];
  /** Matches the server held a score for when the page loaded (from any device). */
  readonly heldScoreMatchIds: readonly string[];
}

/** One part of a pick waiting to be saved. */
type PendingPart =
  | { readonly matchId: string; readonly part: 'tap'; readonly tap: Tap }
  | { readonly matchId: string; readonly part: 'score'; readonly score: Score };

/** Whether a copy of one match's pick holds anything: a tap or a score, even half typed. */
const holdsPick = (pick: LocalPick | undefined) =>
  pick?.tap !== undefined || pick?.score !== undefined;

const sameScore = (a: Score | null, b: Score | null) =>
  a !== null && b !== null && a.home === b.home && a.away === b.away;

/** The parts of one match's pick that differ from what this device last saved. */
const pendingParts = (
  matchId: string,
  pick: LocalPick | undefined,
  sent: LocalPick | undefined,
  { taps, scores }: { taps: boolean; scores: boolean },
): PendingPart[] => {
  const parts: PendingPart[] = [];
  if (taps && pick?.tap !== undefined && pick.tap !== sent?.tap) {
    parts.push({ matchId, part: 'tap', tap: pick.tap });
  }
  // A score goes out once both boxes are filled in.
  const score = fullScore(pick?.score);
  if (scores && score !== null && !sameScore(score, fullScore(sent?.score))) {
    parts.push({ matchId, part: 'score', score });
  }
  return parts;
};

/**
 * Saves picks as the player makes them. The tap and the score are separate parts, each sealed
 * here, in the browser, before it's sent; the server only ever receives ciphertext. A part counts
 * as saved once this device's last save holds it, so parts left unsaved last time go out again
 * when the page opens.
 */
export const useAutoSave = (input: AutoSaveInput) => {
  const { userId, membershipId, roundId, deadline, matchIds, picks, sent, setSent } = input;
  const { taps, scores } = input;
  const [phase, setPhase] = useState<SavePhase>({ name: 'ready' });
  const [heldTaps, setHeldTaps] = useState(() => new Set(input.heldTapMatchIds));
  const [heldScores, setHeldScores] = useState(() => new Set(input.heldScoreMatchIds));
  const triesRef = useRef(0);
  const savingRef = useRef(false);

  // Parts on this device that differ from the ones it last saved.
  const pending = matchIds.flatMap((matchId) =>
    pendingParts(matchId, picks[matchId], sent[matchId], { taps, scores }),
  );
  // Matches this device saved a pick for that the player has since cleared (#484).
  const clears = matchIds.filter(
    (matchId) => !holdsPick(picks[matchId]) && holdsPick(sent[matchId]),
  );
  const pendingKey = [
    ...pending.map((p) =>
      p.part === 'tap'
        ? `${p.matchId}:${p.tap}`
        : `${p.matchId}:${String(p.score.home)}-${String(p.score.away)}`,
    ),
    ...clears.map((matchId) => `${matchId}:clear`),
  ].join(',');
  const locked = input.locked || phase.name === 'locked';

  // The save reads these when it runs, not when it was scheduled.
  const latestRef = useRef({ pending, clears, sent });
  useEffect(() => {
    latestRef.current = { pending, clears, sent };
  });

  const save = useCallback(async () => {
    const { pending: batch, clears: cleared } = latestRef.current;
    if (savingRef.current || (batch.length === 0 && cleared.length === 0)) return;
    savingRef.current = true;
    setPhase({ name: 'saving' });
    let step: SaveStep = 'sending';
    try {
      const deadlineAt = new Date(deadline);
      if (Date.now() >= deadlineAt.getTime()) {
        setPhase({ name: 'locked' });
        return;
      }
      /** Takes a server answer: true once saved, otherwise sets the phase for what went wrong. */
      const accept = (result: Awaited<ReturnType<typeof submitSealedPicks>>) => {
        switch (result.status) {
          case 'saved':
            triesRef.current = 0;
            setHeldTaps(new Set(result.heldTapMatchIds));
            setHeldScores(new Set(result.heldScoreMatchIds));
            return true;
          case 'rate-limited':
            setPhase({ name: 'retry', delay: RATE_LIMIT_DELAY_MS, quiet: true });
            return false;
          case 'locked':
            setPhase({ name: 'locked' });
            return false;
          default:
            setPhase({ name: 'stopped', reason: result.status });
            return false;
        }
      };
      if (cleared.length > 0) {
        const result = await clearSealedPicks({ membershipId, roundId, matchIds: cleared });
        if (!accept(result)) return;
        const next = Object.fromEntries(
          Object.entries(latestRef.current.sent).filter(([matchId]) => !cleared.includes(matchId)),
        );
        setSent(next);
        latestRef.current = { ...latestRef.current, sent: next };
      }
      if (batch.length === 0) {
        setPhase({ name: 'ready' });
        return;
      }
      step = 'sealing';
      const timelock = createTlockTimelock();
      const sealed = await Promise.all(
        batch.map(async (pick) => ({
          matchId: pick.matchId,
          part: pick.part,
          ciphertext: (await sealPick(timelock, QUICKNET, { userId, ...pick }, deadlineAt))
            .ciphertext,
        })),
      );
      step = 'sending';
      const result = await submitSealedPicks({ membershipId, roundId, picks: sealed });
      if (!accept(result)) return;
      const next: Record<string, LocalPick> = { ...latestRef.current.sent };
      for (const pick of batch) {
        next[pick.matchId] =
          pick.part === 'tap'
            ? { ...next[pick.matchId], tap: pick.tap }
            : { ...next[pick.matchId], score: pick.score };
      }
      setSent(next);
      setPhase({ name: 'ready' });
    } catch {
      triesRef.current += 1;
      setPhase(
        triesRef.current >= MAX_TRIES
          ? { name: 'failed', step }
          : { name: 'retry', delay: RETRY_DELAY_MS * 2 ** (triesRef.current - 1), quiet: false },
      );
    } finally {
      savingRef.current = false;
    }
  }, [deadline, membershipId, roundId, setSent, userId]);

  // Save once the player stops tapping, or when the next try is due.
  useEffect(() => {
    if (input.locked || pendingKey === '') return;
    let delay: number;
    if (phase.name === 'ready') delay = SAVE_DELAY_MS;
    else if (phase.name === 'retry') delay = phase.delay;
    else return;
    const timer = setTimeout(() => void save(), delay);
    return () => {
      clearTimeout(timer);
    };
  }, [input.locked, pendingKey, phase, save]);

  // Don't wait for the timer when the player leaves the page or switches app.
  useEffect(() => {
    if (input.locked || (phase.name !== 'ready' && phase.name !== 'retry')) return;
    const flush = () => void save();
    const flushIfHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushIfHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushIfHidden);
    };
  }, [input.locked, phase.name, save]);

  /** After every try failed: start again. */
  const retry = useCallback(() => {
    triesRef.current = 0;
    void save();
  }, [save]);

  /** A new tap after every try failed tries again, once the player stops tapping. */
  const resume = useCallback(() => {
    if (phase.name === 'failed') {
      triesRef.current = 0;
      setPhase({ name: 'ready' });
    }
  }, [phase.name]);

  return {
    phase,
    locked,
    heldTaps,
    heldScores,
    /** Matches with a new or changed pick to save. */
    unsavedIds: new Set(pending.map((p) => p.matchId)),
    /** Matches whose saved pick the player cleared here, which the server may still hold. */
    unclearedIds: new Set(clears),
    retry,
    resume,
  };
};
