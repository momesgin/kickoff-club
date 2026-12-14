import {
  listImportedRounds,
  listMyRoundPicks,
  listPoolStandings,
  listPoolLogoVersions,
  listRoundMatches,
  listRoundPickSplits,
  listRoundPicks,
  listSeasonRounds,
} from '@kickoff/db';
import { BottomNav, Divider, EmptyState, EveryonesPicks, ResultsCard, StatCard } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { scheduleLiveRefresh } from '../../../../lib/live/index.ts';
import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { poolHref, switcherOf } from '../../../../lib/pools/current.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { withTeamLogos } from '../../../../lib/pools/team-logos.ts';
import {
  defaultRound,
  everyonesPicks,
  resultCards,
  roundDetail,
  roundStats,
  summariseRounds,
} from '../../../../lib/results/view.ts';
import { PageTitle } from '../../../_pool/PageTitle.tsx';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import { LiveRefresh } from './LiveRefresh.tsx';
import styles from './results.module.css';
import { ResultsViews } from './ResultsViews.tsx';
import { RoundSwitcher } from './RoundSwitcher.tsx';

import type { RoundSummary } from '../../../../lib/results/view.ts';
import type { Side } from '@kickoff/core';

/**
 * The Results page (Penpot `phone / results`, `desktop / results`): one round's matches with how
 * the pool picked them, and who won the round. `roundNumber` comes from .../results/<number>;
 * without it, the latest round past its deadline.
 */
export async function ResultsScreen({
  poolId,
  roundNumber,
}: {
  poolId: string;
  roundNumber?: number;
}) {
  const user = await requireUser();
  // While a match is on, brings scores up to date after this page is sent (once a minute at most).
  scheduleLiveRefresh();
  const { db } = database();
  const now = new Date();
  const { pools, pool } = await loadPool(user.id, poolId);
  const tabs = playerTabs(pool.poolId, pool.role !== 'player');
  const roundHref = (number: number) => poolHref(pool.poolId, 'results', `/${String(number)}`);

  const header = (
    <PoolHeader
      user={{ name: user.name }}
      {...switcherOf(pools, pool)}
      active="results"
      bandBelow="phone"
    />
  );

  const [seasonRounds, importedRounds] = await Promise.all([
    listSeasonRounds(db, pool.seasonId),
    listImportedRounds(db, pool.poolId),
  ]);
  const imported = new Set(importedRounds);
  const rounds = summariseRounds(seasonRounds, now);
  const round =
    roundNumber === undefined
      ? defaultRound(rounds)
      : rounds.find((candidate) => candidate.number === roundNumber);
  if (roundNumber !== undefined && round === undefined) notFound();

  if (!round) {
    return (
      <div className={styles.screen}>
        {header}
        <main className={styles.main}>
          <PageTitle title="Results" />
          <EmptyState
            icon="clock"
            heading="No results yet"
            body="Results show up here once the fixtures are out and the first round kicks off."
          />
        </main>
        <BottomNav items={tabs} active="results" linkAs={AppLink} />
      </div>
    );
  }

  const sealed = round.state === 'sealed';
  const [roundMatches, logos, splits, poolStandings, mine, roundPicks] = await Promise.all([
    listRoundMatches(db, round.id),
    listPoolLogoVersions(db, pool.poolId),
    sealed ? [] : listRoundPickSplits(db, pool.poolId, round.id),
    listPoolStandings(db, pool.poolId),
    sealed ? [] : listMyRoundPicks(db, pool.membershipId, round.id),
    sealed ? [] : listRoundPicks(db, pool.poolId, round.id),
  ]);
  const matches = withTeamLogos(roundMatches, pool.poolId, logos);
  const statsFor = (summary: RoundSummary) =>
    roundStats({
      state: summary.state,
      standings: poolStandings.filter((row) => row.roundId === summary.id),
      you: pool.membershipId,
      counted:
        seasonRounds
          .find((candidate) => candidate.id === summary.id)
          ?.matches.filter((match) => match.status === 'finished').length ?? 0,
    });
  const standings = poolStandings.filter((row) => row.roundId === round.id);
  // The reveal job writes the round's table once every pick in it is open.
  const revealed = standings.length > 0;
  const myPicks = new Map<string, Side>();
  for (const pick of mine) if (pick.side) myPicks.set(pick.matchId, pick.side);

  const groups = resultCards({
    round,
    matches,
    pickStyle: pool.pickStyle,
    revealed,
    splits,
    mine: myPicks,
    timeZone: user.timeZone,
  });
  const stats = statsFor(round);
  const counted = matches.filter((match) => match.status === 'finished').length;
  const everyone = revealed
    ? everyonesPicks({
        matches,
        standings,
        picks: roundPicks,
        pickStyle: pool.pickStyle,
        you: pool.membershipId,
      })
    : undefined;

  const name = (summary: RoundSummary) => `${pool.roundLabel} ${String(summary.number)}`;
  const link = (summary: RoundSummary | undefined) =>
    summary && { href: roundHref(summary.number), label: name(summary) };
  const index = rounds.indexOf(round);

  return (
    <div className={styles.screen}>
      {header}
      <main className={styles.main}>
        <PageTitle title="Results" className={styles.band}>
          <div className={styles.switcher}>
            <RoundSwitcher
              title={name(round)}
              state={round.state}
              currentId={round.id}
              previous={link(rounds[index - 1])}
              next={link(rounds[index + 1])}
              roundLabel={pool.roundLabel}
              imported={imported.has(round.id)}
              rounds={rounds.toReversed().map((summary) => ({
                id: summary.id,
                label: name(summary),
                href: roundHref(summary.number),
                detail: [
                  roundDetail(summary, statsFor(summary), user.timeZone),
                  ...(imported.has(summary.id) ? ['Imported'] : []),
                ].join(' · '),
              }))}
            />
          </div>
        </PageTitle>

        <ResultsViews
          stats={
            stats.winner && (
              <section className={styles.statCards} aria-label="This round">
                <StatCard value={stats.winner.value} label={stats.winner.label} />
                {stats.yourCorrect && (
                  <StatCard value={stats.yourCorrect.value} label={stats.yourCorrect.label} />
                )}
                {stats.yourRank && (
                  <StatCard
                    className={styles.wideOnly}
                    value={stats.yourRank.value}
                    label={stats.yourRank.label}
                  />
                )}
              </section>
            )
          }
          matches={groups.map((group) => (
            <section key={group.label} className={styles.group}>
              <Divider as="h3" label={group.label} />
              {group.cards.map(({ id, ...card }) => (
                <ResultsCard key={id} {...card} />
              ))}
            </section>
          ))}
          everyone={
            everyone && (
              <section className={styles.everyoneSection} aria-labelledby="everyone-heading">
                <h2 id="everyone-heading" className={styles.sectionTitle}>
                  Everyone’s picks and round leaderboard
                </h2>
                <p className={styles.sectionNote}>
                  Sorted by points this round, with your row pinned at the top. Each shirt is the
                  team picked; faded ones were wrong.
                </p>
                <EveryonesPicks
                  caption={`Everyone’s picks in ${name(round)}`}
                  matches={everyone.matches}
                  players={everyone.players}
                  counted={counted}
                />
              </section>
            )
          }
        />
      </main>
      <BottomNav className={styles.bottomNav} items={tabs} active="results" linkAs={AppLink} />
      {round.state === 'live' && <LiveRefresh />}
    </div>
  );
}
