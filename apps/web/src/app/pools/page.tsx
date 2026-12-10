import {
  findCurrentRound,
  listMyPlaces,
  listMyRoundPicks,
  listPoolSummaries,
  listRoundMatches,
} from '@kickoff/db';
import { AppHeader, EmptyState, PoolCard, PoolRow } from '@kickoff/ui';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { AppLink } from '../../lib/nav.tsx';
import { loadCurrentPool } from '../../lib/pools/server.ts';
import { yourPools } from '../../lib/pools/view.ts';
import styles from './pools.module.css';

import type { PoolOverview } from '../../lib/pools/view.ts';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Your pools' };

/**
 * Your pools (Penpot `phone / your-pools`): every pool the player is in, the one they last opened
 * first with where they stand and what to do next. The logo in the pool header comes here.
 */
export default async function YourPoolsPage() {
  const user = await requireUser();
  const { db } = database();
  const now = new Date();
  const [{ pools, pool: current }, summaries, places] = await Promise.all([
    loadCurrentPool(user.id),
    listPoolSummaries(db, user.id),
    listMyPlaces(db, user.id),
  ]);

  // One look at the fixtures per season and per round, however many pools share them.
  const seasonIds = [...new Set(pools.map((pool) => pool.seasonId))];
  const roundOf = new Map(
    await Promise.all(
      seasonIds.map(async (id) => [id, await findCurrentRound(db, id, now)] as const),
    ),
  );
  const roundIds = [
    ...new Set([...roundOf.values()].flatMap((round) => (round ? [round.id] : []))),
  ];
  const matchCount = new Map(
    await Promise.all(
      roundIds.map(async (id) => [id, (await listRoundMatches(db, id)).length] as const),
    ),
  );

  const overviews = await Promise.all(
    pools.map(async (pool): Promise<PoolOverview | undefined> => {
      const summary = summaries.find((candidate) => candidate.poolId === pool.poolId);
      if (!summary) return undefined;
      const round = roundOf.get(pool.seasonId);
      const place = places.find((candidate) => candidate.poolId === pool.poolId);
      const picked = round ? (await listMyRoundPicks(db, pool.membershipId, round.id)).length : 0;
      return {
        poolId: pool.poolId,
        poolName: pool.poolName,
        role: pool.role,
        competitionName: summary.competitionName,
        seasonName: summary.seasonName,
        playerCount: summary.playerCount,
        ...(place && { place }),
        ...(round && {
          round: {
            window: round.window,
            picked,
            total: matchCount.get(round.id) ?? 0,
          },
        }),
      };
    }),
  );
  const view = yourPools(
    overviews.filter((overview) => overview !== undefined),
    current?.poolId,
    now,
  );

  return (
    <div className={styles.screen}>
      <AppHeader variant="home" user={{ name: user.name, href: '/profile' }} linkAs={AppLink} />
      <div className={styles.band}>
        <div className={styles.bandInner}>
          <h1 className={styles.title}>Your pools</h1>
          <p className={styles.lede} dir="auto">
            {view.current ? 'Pick a pool to play in.' : `Welcome, ${user.name}.`}
          </p>
        </div>
      </div>
      <main className={styles.main}>
        {view.current ? (
          <ul className={styles.list} aria-label="Your pools">
            <li>
              {/* Plain links, not next/link: a prefetch of the switch route would switch pool. */}
              <PoolCard {...view.current} />
            </li>
            {view.others.map((row) => (
              <li key={row.href}>
                <PoolRow {...row} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            heading="You’re not in a pool yet"
            body="Ask your pool’s admin for the invite link. Once you join, your pools show up here."
          />
        )}
      </main>
    </div>
  );
}
