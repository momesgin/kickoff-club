import {
  countMyRoundPicks,
  findCurrentRound,
  isSeasonFinished,
  listMyPendingPools,
  listMyPlaces,
  listPlayerPools,
  listPoolSummaries,
  listRoundMatches,
  PUBLIC_SEARCH_LIMIT,
  searchPublicPools,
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
import { countsRound } from '../../lib/pools/start.ts';
import { yourPools } from '../../lib/pools/view.ts';
import { MainHeader } from '../_pool/MainHeader.tsx';
import { HowItWorks } from './HowItWorks.tsx';
import { JoinWithCode } from './JoinWithCode.tsx';
import { LeagueActions } from './LeagueActions.tsx';
import { LeagueSearch } from './LeagueSearch.tsx';
import { PoolList } from './PoolList.tsx';
import styles from './pools.module.css';
import { PublicResults } from './PublicResults.tsx';

import type { PoolOverview } from '../../lib/pools/view.ts';
import type { LeagueFilter } from './LeagueSearch.tsx';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Your leagues' };

const filterOf = (value: unknown): LeagueFilter =>
  value === 'private' || value === 'public' ? value : 'all';

const players = (count: number) => `${String(count)} ${count === 1 ? 'player' : 'players'}`;

/**
 * Your pools, the Leagues tab (Penpot `phone / your-pools`): every league the player is in, as rows
 * of the same size, those still owing picks first, each with where they stand, their points and
 * the picks still owed (#446). With many pools only the first few show (#414). Pools whose season is
 * over show under them as Finished, with the same limit (#412). The logo in the pool header comes
 * here. Public leagues to join come last. Search and filters narrow both (#530).
 */
export default async function YourPoolsPage({ searchParams }: PageProps<'/leagues'>) {
  const user = await requireUser();
  const { join, deleted, left, all, finished, q, show: showParam, search } = await searchParams;
  const query = typeof q === 'string' ? q.trim().slice(0, 40) : '';
  const show = filterOf(showParam);
  const searching = q !== undefined || showParam !== undefined || search !== undefined;
  const named = (name: string) =>
    query === '' || name.toLocaleLowerCase().includes(query.toLocaleLowerCase());
  // Public leagues you're not in always show, except under Private.
  const showPublic = show !== 'private';
  const { db } = database();
  const now = new Date();
  const [pools, summaries, places, allPending, publicPools] = await Promise.all([
    listPlayerPools(db, user.id),
    listPoolSummaries(db, user.id),
    listMyPlaces(db, user.id),
    listMyPendingPools(db, user.id),
    !showPublic
      ? []
      : searchPublicPools(db, { userId: user.id, query, today: now.toISOString().slice(0, 10) }),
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
      visibility: pool.visibility,
      role: pool.role,
      seasonName: summary.seasonName,
      playerCount: summary.playerCount,
      logo: poolLogo({
        poolId: pool.poolId,
        competitionSlug: summary.competitionSlug,
        logoVersion: summary.logoVersion,
      }),
      ...(place && { place }),
      ...(finishedOf.get(pool.seasonId) && { finished: true }),
      // A league that starts later owes no picks yet (#653).
      ...(round &&
        countsRound(pool, round.number) && {
          round: {
            window: round.window,
            picked,
            total: matchCount.get(round.id) ?? 0,
          },
        }),
    };
  });
  const everything = yourPools(overviews.filter((overview) => overview !== undefined));
  const hasPools = everything.rows.length > 0 || everything.finished.length > 0;
  const inLeague = pools.length > 0;

  // The player's own leagues that the search and filter leave showing. A league still waiting for
  // the admin's yes is private, since a public one lets you in at once.
  const kept = (row: { readonly name: string; readonly access?: 'private' | 'public' }) =>
    named(row.name) && (show === 'all' || row.access === show);
  const view = {
    ...everything,
    rows: everything.rows.filter(kept),
    finished: everything.finished.filter(kept),
  };
  const pending = show === 'public' ? [] : allPending.filter((row) => named(row.poolName));
  const noneOfMine =
    searching &&
    show !== 'public' &&
    (query !== '' || show !== 'all') &&
    hasPools &&
    view.rows.length + view.finished.length + pending.length === 0;
  const openAll = all !== undefined || query !== '';
  const results = publicPools.map((pool) => ({
    poolId: pool.poolId,
    name: pool.poolName,
    meta: players(pool.playerCount),
    logo: poolLogo(pool),
  }));

  const main = (
    <main className={[styles.main, hasPools && styles.withPools].filter(Boolean).join(' ')}>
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
      <LeagueSearch
        key={searching ? 'open' : 'closed'}
        open={searching}
        query={query}
        show={show}
      />
      {noneOfMine && (
        <p className={styles.note}>
          {query === ''
            ? 'None of your leagues are private.'
            : `None of your leagues match “${query}”.`}
        </p>
      )}
      {view.rows.length > 0 &&
        (view.finished.length > 0 ? (
          <section className={styles.section} aria-labelledby="this-season">
            <h2 id="this-season" className={styles.overline}>
              This season
            </h2>
            <PoolList rows={view.rows} shown={view.shown} open={openAll} />
          </section>
        ) : (
          <PoolList rows={view.rows} shown={view.shown} open={openAll} />
        ))}
      {!hasPools && allPending.length === 0 && !searching && (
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
            open={finished !== undefined || query !== ''}
            label="Finished leagues"
            allHref="/leagues?finished=1"
            noun="finished leagues"
          />
        </section>
      )}
      {/* With leagues, phones show these in the header (LeagueActions) and wide screens beside the
          title (#556). */}
      <div className={[styles.actions, hasPools && styles.actionsBelow].filter(Boolean).join(' ')}>
        <Link href="/leagues/new" className={buttonClassName({ fullWidth: true })}>
          <Icon name="plus" />
          Create a league
        </Link>
        <JoinWithCode open={join !== undefined} />
      </div>
      {showPublic && (searching || results.length > 0) && (
        <section
          className={[styles.section, styles.publicLeagues].join(' ')}
          aria-labelledby="public-results"
        >
          <h2 id="public-results" className={styles.overline}>
            {results.length === 0
              ? query === ''
                ? 'No public leagues to join yet'
                : `No public leagues to join match “${query}”`
              : results.length === PUBLIC_SEARCH_LIMIT
                ? `The ${String(results.length)} biggest public leagues to join`
                : `${String(results.length)} public ${results.length === 1 ? 'league' : 'leagues'} to join`}
          </h2>
          {results.length > 0 && <PublicResults results={results} />}
          {searching && (
            <p className={styles.note}>
              Private leagues don’t show in search. They need an invite link or code.
            </p>
          )}
        </section>
      )}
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
      {hasPools ? (
        <LeagueActions
          joinOpen={join !== undefined}
          searching={searching}
          query={query}
          show={show}
        >
          <h1 className={styles.title}>Your leagues</h1>
          <p className={styles.lede}>Pick a league, or start a new one.</p>
          <div className={styles.bandActions}>
            <JoinWithCode open={join !== undefined} fullWidth={false} />
            <Link href="/leagues/new" className={buttonClassName()}>
              <Icon name="plus" />
              Create a league
            </Link>
          </div>
        </LeagueActions>
      ) : (
        <div className={[styles.band, headerBandClassName('phone')].join(' ')}>
          <div className={[styles.bandInner, styles.wide].join(' ')}>
            <h1 className={styles.title}>Your leagues</h1>
            <p className={styles.lede} dir="auto">
              {`Welcome, ${user.name}.`}
            </p>
          </div>
        </div>
      )}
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
