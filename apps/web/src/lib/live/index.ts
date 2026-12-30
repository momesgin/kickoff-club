import 'server-only';

import { QUICKNET } from '@kickoff/core';
import { hasOverdueMatch } from '@kickoff/db';
import {
  createBigBallsSource,
  createFootballDataClient,
  createFootballDataProvider,
  STUCK_HOURS,
  withLiveScores,
} from '@kickoff/fixtures';
import { after } from 'next/server';

import { env } from '../../env.ts';
import { database } from '../db.ts';
import { revealAndScore, revealTimelock } from '../reveal/index.ts';
import { refreshForPage, refreshLiveScores } from './refresh.ts';

/** Brings live scores up to date. Never rejects, so it can't fail a page. */
const updateLiveScores = async (): Promise<void> => {
  try {
    const { FOOTBALL_DATA_API_KEY, BIGBALLS_API_KEY } = env();
    const footballData = FOOTBALL_DATA_API_KEY
      ? createFootballDataProvider(createFootballDataClient({ apiKey: FOOTBALL_DATA_API_KEY }))
      : undefined;
    // With a Big Balls key too, live scores come from Big Balls and football-data.org is the
    // backup (#603).
    const provider =
      footballData && BIGBALLS_API_KEY
        ? withLiveScores(footballData, createBigBallsSource({ apiKey: BIGBALLS_API_KEY }), {
            onError: (error) => {
              console.warn(
                'Big Balls failed, using football-data.org',
                error instanceof Error ? error.message : error,
              );
            },
          })
        : footballData;
    const { db } = database();
    const now = new Date();
    await refreshLiveScores({
      db,
      provider,
      now,
      // Locks rounds, opens picks and updates the tables. Emails stay with the scheduled
      // workflow (`/api/jobs/reveal`), so opening a page never sends anyone an email.
      afterScores: async () => {
        await revealAndScore({ db, timelock: revealTimelock(), chain: QUICKNET, now });
      },
    });
  } catch (error) {
    console.error('Live score update failed', error instanceof Error ? error.message : error);
  }
};

/**
 * Brings live scores up to date after this page is sent, so nobody waits for the provider. Does
 * nothing without `FOOTBALL_DATA_API_KEY`, with no match on, or when another page already updated
 * them this minute. Never fails the page. Pages that show scores use `refreshScoresForPage`.
 */
export const scheduleLiveRefresh = (): void => {
  after(updateLiveScores);
};

/**
 * The same for pages that show scores; await it before loading them. It only makes the page wait
 * when a match that should be over isn't finished in our data, so the first visitor after full
 * time doesn't see it as live.
 */
export const refreshScoresForPage = (): Promise<void> =>
  refreshForPage({
    overdue: async () =>
      env().FOOTBALL_DATA_API_KEY !== undefined &&
      (await hasOverdueMatch(database().db, new Date(), { stuckHours: STUCK_HOURS })),
    update: updateLiveScores,
    afterPage: after,
  });
