import { PAGE_SIZE, clampPage, pageCount, pageOf, pageOffset } from '@kickoff/core';
import {
  findRoundBoardRow,
  listMyRoundPicks,
  listPoolLogoVersions,
  listRoundBoardPage,
  listRoundLeaders,
  listRoundMatches,
  listRoundPickSplits,
  listRoundPicks,
  listScoredRounds,
  listSeasonRounds,
} from '@kickoff/db';
import { BottomNav, EmptyState, EveryonesPicks, Pager, StatCard } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { scheduleLiveRefresh } from '../../../../lib/live/index.ts';
import { AppLink, mainTabs } from '../../../../lib/nav.tsx';
import { pageLabel, pagerLinks } from '../../../../lib/paging.ts';
import { leagueOf, poolHref } from '../../../../lib/pools/current.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { withTeamLogos } from '../../../../lib/pools/team-logos.ts';
import {
  defaultRound,
  everyonesPicks,
  matchPicksSheets,
  resultCards,
  roundDetail,
  roundStats,
  summariseRounds,
} from '../../../../lib/results/view.ts';
import { LeagueBand } from '../../../_pool/LeagueBand.tsx';
import { MainHeader } from '../../../_pool/MainHeader.tsx';
import { LiveRefresh } from '../../../results/LiveRefresh.tsx';
import styles from '../../../results/results.module.css';
import { ResultsMatches } from '../../../results/ResultsMatches.tsx';
import { RoundSwitcher } from '../../../results/RoundSwitcher.tsx';
import { ResultsViews } from './ResultsViews.tsx';

import type { RoundSummary } from '../../../../lib/results/view.ts';
import type { Score, Tap } from '@kickoff/core';

/**
 * A league's Everyone's picks (#446): one round's matches with how the league picked them, who
 * won the round, and every player's picks. `roundNumber` comes from .../everyone/<number>;
 * without it, the latest round past its deadline. A big league shows 50 players a page (#449),
 * starting on the page you are on; `page` comes from `?page=`.
 */
export async function EveryoneScreen({
  poolId,
  roundNumber,
  page: requestedPage,
}: {
  poolId: string;
  roundNumber?: number;
  page?: number;
}) {
  const user = await requireUser();
  // While a match is on, brings scores up to date after this page is sent (once a minute at most).
  scheduleLiveRefresh();
  const { db } = database();
  const now = new Date();
  const { pool } = await loadPool(user.id, poolId);
  const league = leagueOf(pool);
  const roundHref = (number: number) => poolHref(pool.poolId, 'everyone', `/${String(number)}`);

  const header = (
    <>
      <MainHeader user={{ name: user.name }} active="leagues" bandBelow="phone" />
      <LeagueBand league={league} active="everyone" />
    </>
  );

  const seasonRounds = await listSeasonRounds(db, pool.seasonId);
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
          <EmptyState
            className={styles.empty}
            icon="clock"
            heading="No results yet"
            body="Results show up here once the fixtures are out and the first round kicks off."
          />
        </main>
        <BottomNav items={mainTabs} active="leagues" linkAs={AppLink} />
      </div>
    );
  }

  const sealed = round.state === 'sealed';
  const [roundMatches, logos, splits, scored, leaders, mine, myBoardRow] = await Promise.all([
    listRoundMatches(db, round.id),
    listPoolLogoVersions(db, pool.poolId),
    sealed ? [] : listRoundPickSplits(db, pool.poolId, round.id),
    listScoredRounds(db, pool.poolId),
    listRoundLeaders(db, pool.poolId, pool.membershipId),
    sealed ? [] : listMyRoundPicks(db, user.id, round.id),
    sealed ? undefined : findRoundBoardRow(db, pool.poolId, round.id, pool.membershipId),
  ]);
  const matches = withTeamLogos(roundMatches, pool.poolId, logos);
  const statsFor = (summary: RoundSummary) =>
    roundStats({
      state: summary.state,
      rows: leaders.filter((row) => row.roundId === summary.id),
      you: pool.membershipId,
      counted:
        seasonRounds
          .find((candidate) => candidate.id === summary.id)
          ?.matches.filter((match) => match.status === 'finished').length ?? 0,
    });
  // The reveal job writes the round's table once every pick in it is open.
  const board = scored.find((entry) => entry.roundId === round.id);
  const revealed = board !== undefined;
  const pages = pageCount(board?.players ?? 0);
  const page = clampPage(
    requestedPage ?? (myBoardRow === undefined ? 1 : pageOf(myBoardRow.position)),
    pages,
  );
  const pageRows = board
    ? await listRoundBoardPage(db, pool.poolId, round.id, {
        limit: PAGE_SIZE,
        offset: pageOffset(page),
      })
    : [];
  // Your row stays pinned at the top on every page.
  const boardRows =
    myBoardRow === undefined || pageRows.some((row) => row.membershipId === myBoardRow.membershipId)
      ? pageRows
      : [...pageRows, myBoardRow];
  const roundPicks = revealed
    ? await listRoundPicks(
        db,
        pool.poolId,
        round.id,
        boardRows.map((row) => row.membershipId),
      )
    : [];
  // This league reads the tap or the score, so only that part shows (#469).
  const readsTap = pool.pickStyle === 'home_away';
  const myTaps = new Map<string, Tap>();
  const myScores = new Map<string, Score>();
  for (const pick of mine) {
    if (pick.side) myTaps.set(pick.matchId, pick.side);
    if (pick.score) myScores.set(pick.matchId, pick.score);
  }

  const groups = resultCards({
    round,
    matches,
    pickStyle: pool.pickStyle,
    revealed,
    splits,
    ...(readsTap ? { myTaps } : { myScores }),
    timeZone: user.timeZone,
  });
  const stats = statsFor(round);
  const counted = matches.filter((match) => match.status === 'finished').length;
  const everyone = revealed
    ? everyonesPicks({
        matches,
        standings: boardRows,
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
        <div className={styles.leagueSwitcher}>
          <RoundSwitcher
            title={name(round)}
            state={round.state}
            currentId={round.id}
            previous={link(rounds[index - 1])}
            next={link(rounds[index + 1])}
            roundLabel={pool.roundLabel}
            rounds={rounds.toReversed().map((summary) => ({
              id: summary.id,
              label: name(summary),
              href: roundHref(summary.number),
              detail: roundDetail(summary, statsFor(summary), user.timeZone),
            }))}
          />
        </div>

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
          matches={
            <ResultsMatches
              groups={groups}
              {...(everyone && {
                sheets: matchPicksSheets(groups, everyone.players, pool.pickStyle),
              })}
            />
          }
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
                  {...(pages > 1 && {
                    showAllLabel: `Show all ${String(everyone.players.length)} on this page`,
                  })}
                />
                {pages > 1 && board && (
                  <Pager
                    label={pageLabel(page, board.players)}
                    aria-label="Pages of players"
                    linkAs={AppLink}
                    {...pagerLinks(roundHref(round.number), page, pages)}
                  />
                )}
              </section>
            )
          }
        />
      </main>
      <BottomNav className={styles.bottomNav} items={mainTabs} active="leagues" linkAs={AppLink} />
      {round.state === 'live' && <LiveRefresh />}
      {round.nextKickoff && <LiveRefresh from={round.nextKickoff.getTime()} />}
    </div>
  );
}
