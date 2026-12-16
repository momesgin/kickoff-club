import {
  countMyRoundPicks,
  findCurrentRound,
  isSeasonFinished,
  listCompetitionLeaguesToJoin,
  listMyPendingPools,
  listMyPlaces,
  listPlayerPools,
  listPoolSummaries,
  listRoundMatches,
} from '@kickoff/db';
import {
  AppHeader,
  BottomNav,
  buttonClassName,
  EmptyState,
  headerBandClassName,
  Icon,
  Notice,
  PoolRow,
} from '@kickoff/ui';
import Link from 'next/link';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { AppLink, mainTabs } from '../../lib/nav.tsx';
import { poolLogo } from '../../lib/pools/pool-logo.ts';
import { yourPools } from '../../lib/pools/view.ts';
import { MainHeader } from '../_pool/MainHeader.tsx';
import { joinLeagueAction } from './actions.ts';
import { HowItWorks } from './HowItWorks.tsx';
import { JoinLeagueCard } from './JoinLeagueCard.tsx';
import { JoinWithCode } from './JoinWithCode.tsx';
import { PoolList } from './PoolList.tsx';
import styles from './pools.module.css';

import type { PoolOverview } from '../../lib/pools/view.ts';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Your leagues' };

/**
 * Your pools, the Leagues tab (Penpot `phone / your-pools`): every league the player is in, as rows
 * of the same size, those still owing picks first, each with where they stand, their points and
 * the picks still owed (#446). With many pools only the first few show (#414). Pools whose season is
 * over show under them as Finished, with the same limit (#412). The logo in the pool header comes
 * here.
 */
export default async function YourPoolsPage({ searchParams }: PageProps<'/leagues'>) {
  const user = await requireUser();
  const { join, deleted, left, all, finished } = await searchParams;
  const { db } = database();
  const now = new Date();
  const [pools, summaries, places, pending, toJoin] = await Promise.all([
    listPlayerPools(db, user.id),
    listPoolSummaries(db, user.id),
    listMyPlaces(db, user.id),
    listMyPendingPools(db, user.id),
    listCompetitionLeaguesToJoin(db, user.id, now),
  ]);

  // One look at the fixtures per season and per round, however many pools share them.
  const seasonIds = [...new Set(pools.map((pool) => pool.seasonId))];
  const [roundOf, finishedOf] = await Promise.all([
    Promise.all(
      seasonIds.map(async (id) => [id, await findCurrentRound(db, id, now)] as const),
    ).then((entries) => new Map(entries)),
    Promise.all(seasonIds.map(async (id) => [id, await isSeasonFinished(db, id)] as const)).then(
      (entries) => new Map(entries),
    ),
  ]);
  const roundIds = [
    ...new Set([...roundOf.values()].flatMap((round) => (round ? [round.id] : []))),
  ];
  const matchCount = new Map(
    await Promise.all(
      roundIds.map(async (id) => [id, (await listRoundMatches(db, id)).length] as const),
    ),
  );

  // The player's picks in every pool's current round, in one query (#415).
  const pickCounts = await countMyRoundPicks(
    db,
    pools.flatMap((pool) => {
      const round = roundOf.get(pool.seasonId);
      return round ? [{ membershipId: pool.membershipId, roundId: round.id }] : [];
    }),
  );

  const overviews = pools.map((pool): PoolOverview | undefined => {
    const summary = summaries.find((candidate) => candidate.poolId === pool.poolId);
    if (!summary) return undefined;
    const round = roundOf.get(pool.seasonId);
    const place = places.find((candidate) => candidate.poolId === pool.poolId);
    const picked = round ? (pickCounts.get(`${pool.membershipId}:${round.id}`) ?? 0) : 0;
    return {
      poolId: pool.poolId,
      poolName: pool.poolName,
      kind: pool.poolKind,
      role: pool.role,
      competitionName: summary.competitionName,
      seasonName: summary.seasonName,
      playerCount: summary.playerCount,
      logo: poolLogo({
        poolId: pool.poolId,
        competitionSlug: summary.competitionSlug,
        logoVersion: summary.logoVersion,
      }),
      ...(place && { place }),
      ...(finishedOf.get(pool.seasonId) && { finished: true }),
      ...(round && {
        round: {
          window: round.window,
          picked,
          total: matchCount.get(round.id) ?? 0,
        },
      }),
    };
  });
  const view = yourPools(
    overviews.filter((overview) => overview !== undefined),
    now,
  );
  const hasPools = view.rows.length > 0 || view.finished.length > 0;
  const inLeague = pools.length > 0;

  const main = (
    <main className={styles.main}>
      {/* After a delete (#404). It names no pool, so a link someone sends can't show a made-up one. */}
      {deleted !== undefined && (
        <Notice kind="info" icon="check" live>
          League deleted. Each player gets an email with where they finished.
        </Notice>
      )}
      {/* After leaving a pool (#438), naming no pool for the same reason. */}
      {left !== undefined && (
        <Notice kind="info" icon="check" live>
          You left the league. Your points stay on its table.
        </Notice>
      )}
      {view.rows.length > 0 &&
        (view.finished.length > 0 ? (
          <section className={styles.section} aria-labelledby="this-season">
            <h2 id="this-season" className={styles.overline}>
              This season
            </h2>
            <PoolList rows={view.rows} shown={view.shown} open={all !== undefined} />
          </section>
        ) : (
          <PoolList rows={view.rows} shown={view.shown} open={all !== undefined} />
        ))}
      {!hasPools && pending.length === 0 && (
        <EmptyState
          heading="You’re not in a league yet"
          body="Ask a friend for their league’s invite link, or start your own and invite them."
        />
      )}
      {pending.length > 0 && (
        <ul className={styles.list} aria-label="Waiting to join">
          {pending.map((row) => (
            <li key={row.poolId}>
              <PoolRow
                name={row.poolName}
                meta="Pending · waiting for the admin to approve"
                href={`/join/${row.inviteCode}`}
                linkAs={AppLink}
              />
            </li>
          ))}
        </ul>
      )}
      {view.finished.length > 0 && (
        <section className={styles.section} aria-labelledby="finished">
          <h2 id="finished" className={styles.overline}>
            Finished
          </h2>
          <PoolList
            rows={view.finished}
            shown={view.finishedShown}
            open={finished !== undefined}
            label="Finished leagues"
            allHref="/leagues?finished=1"
            noun="finished leagues"
          />
        </section>
      )}
      <Link href="/leagues/new" className={buttonClassName({ fullWidth: true })}>
        <Icon name="plus" />
        Create a league
      </Link>
      <JoinWithCode open={join !== undefined} />
      {toJoin.map((league) => (
        <JoinLeagueCard
          key={league.poolId}
          name={league.poolName}
          competitionName={league.competitionName}
          seasonName={league.seasonName}
          logo={poolLogo({ ...league, logoVersion: null })}
          playerName={user.name}
          action={joinLeagueAction.bind(null, league.poolId)}
        />
      ))}
      <p className={styles.note}>
        Anyone can create a league. You’ll be its admin, and you play like everyone else.
      </p>
    </main>
  );

  return (
    <div className={styles.screen}>
      {inLeague ? (
        <MainHeader user={{ name: user.name }} active="leagues" bandBelow="phone" />
      ) : (
        <AppHeader
          variant="home"
          user={{ name: user.name, href: '/profile' }}
          bandBelow="phone"
          linkAs={AppLink}
        />
      )}
      <div className={[styles.band, headerBandClassName('phone')].join(' ')}>
        <div className={[styles.bandInner, !hasPools && styles.wide].filter(Boolean).join(' ')}>
          <h1 className={styles.title}>Your leagues</h1>
          <p className={styles.lede} dir="auto">
            {hasPools ? 'Pick a league, or start a new one.' : `Welcome, ${user.name}.`}
          </p>
        </div>
      </div>
      {hasPools ? (
        main
      ) : (
        <div className={styles.columns}>
          {main}
          <HowItWorks />
        </div>
      )}
      {/* My picks and Results need a league, so a player in none sees no tabs yet. */}
      {inLeague && (
        <BottomNav
          className={styles.bottomNav}
          items={mainTabs}
          active="leagues"
          linkAs={AppLink}
        />
      )}
    </div>
  );
}
