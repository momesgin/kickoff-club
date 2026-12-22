import { formatKickoff, formatTimeLeft } from '@kickoff/core';
import {
  findCurrentRound,
  listMyPlaces,
  listMyRoundPicks,
  listPoolLogoVersions,
  listPoolSummaries,
  listRoundMatches,
  listTeamLogoVersions,
  loadPoolRecap,
} from '@kickoff/db';
import { BottomNav, EmptyState } from '@kickoff/ui';
import { redirect } from 'next/navigation';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { scheduleLiveRefresh } from '../../lib/live/index.ts';
import { AppLink, mainTabs } from '../../lib/nav.tsx';
import { sideLeagues } from '../../lib/picks/side.ts';
import { groupByKickoff } from '../../lib/picks/view.ts';
import { poolHref } from '../../lib/pools/current.ts';
import { homeAwayNotes, listNames, scoreRules } from '../../lib/pools/rules.ts';
import { loadPlayerSeason } from '../../lib/pools/server.ts';
import { withTeamLogos } from '../../lib/pools/team-logos.ts';
import { seasonOverView } from '../../lib/season-end/view.ts';
import { MainHeader } from '../_pool/MainHeader.tsx';
import { PageTitle } from '../_pool/PageTitle.tsx';
import styles from './picks.module.css';
import { PicksForm } from './PicksForm.tsx';
import { PicksSide } from './PicksSide.tsx';
import { RulesButton } from './RulesButton.tsx';
import { SeasonOver } from './SeasonOver.tsx';

import type { Score, Tap } from '@kickoff/core';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My picks' };

/**
 * My picks (Penpot `phone / my-picks`): one page for every league. One pick counts in every
 * league of the season, so no league is chosen here (#446). Players type the score for their
 * score leagues, and tap Home or Away for a home/away league (#468).
 */
export default async function MyPicksPage() {
  const user = await requireUser();
  // While a match is on, brings scores up to date after this page is sent (once a minute at most).
  scheduleLiveRefresh();
  const { db } = database();
  const now = new Date();
  const season = await loadPlayerSeason(user.id, now);
  // Nothing to pick without a league: Leagues has Create and Join.
  if (!season) redirect('/leagues');
  const { pools } = season;
  const [first] = pools;
  // A home/away league reads the Home or Away tap, a score league the score (#467).
  const tapLeagues = pools.filter((p) => p.pickStyle === 'home_away');
  const scoreLeagues = pools.filter((p) => p.pickStyle === 'score');
  const round = await findCurrentRound(db, season.seasonId, now);

  // The tab bar sits under the submit bar when there is one (see PicksForm), else on its own.
  const tabBar = (
    <BottomNav className={styles.bottomNav} items={mainTabs} active="picks" linkAs={AppLink} />
  );
  let nav: typeof tabBar | undefined = tabBar;
  let content;
  if (season.finished) {
    // One league: its recap. More than one: each has its own winner, so on to Leagues.
    content =
      pools.length === 1 ? (
        <SeasonOver
          view={seasonOverView(await loadPoolRecap(db, first.poolId), first)}
          href={poolHref(first.poolId, 'table')}
        />
      ) : (
        <SeasonOver
          view={{ winner: null, mine: null }}
          href="/leagues"
          linkLabel="See your leagues"
        />
      );
  } else if (!round || round.window.state === 'empty') {
    content = (
      <EmptyState
        className={styles.empty}
        icon="clock"
        heading="No matches to pick yet"
        body="The fixtures haven’t been published. Check back closer to the start of the season."
      />
    );
  } else {
    nav = undefined;
    const [roundMatches, logos, ownLogos, mine, summaries, places] = await Promise.all([
      listRoundMatches(db, round.id),
      // A league's own team logos show to a player in that league alone. With more leagues, each
      // may have its own, so the teams' own logos (#511) or the shirts show.
      pools.length === 1 ? listPoolLogoVersions(db, first.poolId) : new Map<string, string>(),
      listTeamLogoVersions(db),
      listMyRoundPicks(db, user.id, round.id),
      // Where the player stands in each league, for the side panel on wide screens (#555).
      listPoolSummaries(db, user.id),
      listMyPlaces(db, user.id),
    ]);
    const matches = withTeamLogos(roundMatches, first.poolId, logos, ownLogos);
    const revealed: Record<string, { tap: Tap | null; score: Score | null }> = {};
    for (const pick of mine) {
      if (pick.side || pick.score) revealed[pick.matchId] = { tap: pick.side, score: pick.score };
    }

    content = (
      <PicksForm
        userId={user.id}
        // Any membership in the season lets the player pick: the pick belongs to the player.
        membershipId={first.membershipId}
        roundId={round.id}
        title={`${first.roundLabel} ${String(round.number)}`}
        deadline={round.window.deadline.toISOString()}
        locksAt={formatKickoff(round.window.deadline, user.timeZone)}
        timeLeft={formatTimeLeft(round.window.deadline, now)}
        locked={round.window.state === 'locked'}
        tapLeagueNames={tapLeagues.map((p) => p.poolName)}
        scoreLeagueNames={scoreLeagues.map((p) => p.poolName)}
        groups={groupByKickoff(matches, user.timeZone)}
        heldTapMatchIds={mine.filter((pick) => pick.hasTap).map((pick) => pick.matchId)}
        heldScoreMatchIds={mine.filter((pick) => pick.hasScore).map((pick) => pick.matchId)}
        revealed={revealed}
        nav={tabBar}
        aside={
          <PicksSide
            leagues={sideLeagues(
              pools,
              new Map(summaries.map((summary) => [summary.poolId, summary.playerCount])),
              places,
            )}
            rules={scoreLeagues.length > 0 ? scoreRules : []}
            notes={homeAwayNotes(tapLeagues)}
          />
        }
      />
    );
  }

  return (
    <div className={styles.screen}>
      <MainHeader user={{ name: user.name }} active="picks" bandBelow="phone" />
      <main className={styles.main}>
        <PageTitle
          title="My picks"
          subtitle="Pick a score for every match before kickoff."
          badge={
            <RulesButton
              rules={scoreLeagues.length > 0 ? scoreRules : []}
              notes={homeAwayNotes(tapLeagues)}
              countsIn={`Your picks count in ${listNames(pools.map((p) => p.poolName))}.`}
            />
          }
          sameOnWide
        />
        {content}
      </main>
      {nav}
    </div>
  );
}
