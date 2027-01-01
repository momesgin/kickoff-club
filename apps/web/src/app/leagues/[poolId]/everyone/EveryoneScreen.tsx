import { PAGE_SIZE, clampPage, pageCount, pageOf, pageOffset } from '@kickoff/core';
import {
  findRoundBoardRow,
  hasPickedRound,
  listPoolLogoVersions,
  listRoundBoardPage,
  listRoundLeaders,
  listRoundMatches,
  listRoundPicks,
  listRoundScoreCounts,
  listScoredRounds,
  listSeasonRounds,
  listTeamLogoVersions,
  loadRoundTurnout,
} from '@kickoff/db';
import { BottomNav, EmptyState, Notice, Pager, StatCard } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { offersAssistant } from '../../../../lib/assistant/server.ts';
import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { refreshScoresForPage } from '../../../../lib/live/index.ts';
import { AppLink, mainTabs } from '../../../../lib/nav.tsx';
import { pageLabel, pagerLinks } from '../../../../lib/paging.ts';
import { leagueOf, poolHref } from '../../../../lib/pools/current.ts';
import { turnoutView } from '../../../../lib/pools/matchweek.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { countsRound } from '../../../../lib/pools/start.ts';
import { withTeamLogos } from '../../../../lib/pools/team-logos.ts';
import {
  currentOpenRound,
  everyonesPicks,
  matchPickLists,
  matchPicksSheets,
  mostPickedScores,
  picksTabRound,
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
import { AssistantButton } from '../manage/assistant/AssistantButton.tsx';
import { WhoIsIn } from './WhoIsIn.tsx';

import type { RoundSummary } from '../../../../lib/results/view.ts';

/**
 * Above this many players, a match lists only your pick and opens the rest in a sheet, and before
 * the deadline the page counts who is in without naming anyone.
 */
const LIST_EVERYONE_UP_TO = 12;

/**
 * A league's Picks tab (#446, #496): one round's matches, each with how everyone in the league
 * picked it, and who won the round. Before the deadline, it says who is in instead (#594).
 * `roundNumber` comes from .../everyone/<number>; without it, `picksTabRound` chooses between the
 * latest results and the open round. A big league shows your pick under each match and opens the
 * rest in a sheet, 50 players a page (#449), starting on the page you are on; `page` comes from
 * `?page=`.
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
  // Brings scores up to date while a match is on, once a minute at most. The page only waits for it
  // when a match should be over but isn’t finished in our data.
  await refreshScoresForPage();
  const { db } = database();
  const now = new Date();
  const { pool, pools } = await loadPool(user.id, poolId);
  const league = leagueOf(pool);
  const roundHref = (number: number) => poolHref(pool.poolId, 'everyone', `/${String(number)}`);

  const header = (
    <>
      <MainHeader user={{ name: user.name }} active="leagues" bandBelow="phone" />
      <LeagueBand league={league} active="everyone" leagues={pools} />
    </>
  );

  const seasonRounds = await listSeasonRounds(db, pool.seasonId);
  const rounds = summariseRounds(seasonRounds, now);
  // The round My picks shows: later ones are sealed too, but nobody can pick them yet.
  const open = currentOpenRound(rounds);
  const round =
    roundNumber === undefined
      ? picksTabRound(rounds, {
          now,
          allPicked:
            open !== undefined && (await hasPickedRound(db, { userId: user.id, roundId: open.id })),
        })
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
        <BottomNav
          className={styles.bottomNav}
          items={mainTabs}
          active="leagues"
          linkAs={AppLink}
        />
      </div>
    );
  }

  const sealed = round.state === 'sealed';
  const counts = countsRound(pool, round.number);
  const [roundMatches, logos, ownLogos, scored, leaders, myBoardRow, turnout] = await Promise.all([
    listRoundMatches(db, round.id),
    listPoolLogoVersions(db, pool.poolId),
    listTeamLogoVersions(db),
    listScoredRounds(db, pool.poolId),
    listRoundLeaders(db, pool.poolId, pool.membershipId),
    sealed ? undefined : findRoundBoardRow(db, pool.poolId, round.id, pool.membershipId),
    counts && round.id === open?.id
      ? loadRoundTurnout(db, {
          poolId: pool.poolId,
          roundId: round.id,
          // The players in Everyone's EPL are strangers, so it never lists names.
          listUpTo: pool.poolKind === 'competition' ? 0 : LIST_EVERYONE_UP_TO,
        })
      : undefined,
  ]);
  const matches = withTeamLogos(roundMatches, pool.poolId, logos, ownLogos);
  const statsFor = (summary: RoundSummary) =>
    roundStats({
      state: summary.state,
      pickStyle: pool.pickStyle,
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
  const big = board !== undefined && board.players > LIST_EVERYONE_UP_TO;
  // A big league shows its most picked scores under each match (#497).
  const scoreCounts = big ? await listRoundScoreCounts(db, pool.poolId, round.id) : [];
  // Your own pick shows in the list under each card, with everyone else's (#496).
  const groups = resultCards({
    round,
    matches,
    pickStyle: pool.pickStyle,
    revealed,
    timeZone: user.timeZone,
  });
  const stats = statsFor(round);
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
  const assistant = offersAssistant(pool.role);

  return (
    <div className={styles.screen}>
      {header}
      <main className={[styles.main, assistant && styles.withAssistant].filter(Boolean).join(' ')}>
        <div className={styles.roundSwitcher}>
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

        <div className={styles.columns}>
          {stats.winner && (
            <div className={styles.stats}>
              <section className={styles.statCards} aria-label="This round">
                <StatCard value={stats.winner.value} label={stats.winner.label} />
                {stats.yours && <StatCard value={stats.yours.value} label={stats.yours.label} />}
                {stats.yourRank && (
                  <StatCard
                    className={styles.wideOnly}
                    value={stats.yourRank.value}
                    label={stats.yourRank.label}
                  />
                )}
              </section>
            </div>
          )}
          {turnout && turnout.total > 0 && (
            <div className={styles.stats}>
              <WhoIsIn view={turnoutView(turnout, pool.membershipId)} />
            </div>
          )}
          <div className={styles.results}>
            {!counts && (
              <Notice kind="info" icon="info">
                {`This league starts with ${pool.roundLabel} ${String(pool.startsFromRound)}, so ${name(round)} doesn’t count here.`}
              </Notice>
            )}
            {sealed && <Notice kind="info">Picks are sealed until kickoff.</Notice>}
            {pool.pickStyle === 'home_away' && (
              <Notice kind="info" icon="info">
                Scores count as Home or Away. A draw counts as Away.
              </Notice>
            )}
            <ResultsMatches
              groups={groups}
              {...(everyone && {
                sheets: matchPicksSheets(groups, everyone.players, pool.pickStyle),
                lists: matchPickLists(groups, everyone.players, pool.pickStyle),
                listMode: pool.pickStyle === 'score' ? 'scores' : 'sides',
                ...(big && {
                  bigLeague: board.players,
                  mostPicked: mostPickedScores(groups, scoreCounts),
                }),
              })}
            />
            {pages > 1 && board && (
              <Pager
                label={pageLabel(page, board.players)}
                aria-label="Pages of players in See all"
                linkAs={AppLink}
                {...pagerLinks(roundHref(round.number), page, pages)}
              />
            )}
          </div>
        </div>
      </main>
      {/* The bottom nav, and the assistant's floating button just above it for admins (#723). */}
      <div className={styles.bottomNav}>
        {assistant && <AssistantButton poolId={pool.poolId} poolName={pool.poolName} />}
        <BottomNav items={mainTabs} active="leagues" linkAs={AppLink} />
      </div>
      {round.state === 'live' && <LiveRefresh />}
      {round.nextKickoff && <LiveRefresh from={round.nextKickoff.getTime()} />}
    </div>
  );
}
