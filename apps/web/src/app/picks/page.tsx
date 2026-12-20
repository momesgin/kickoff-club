import { deadlineLabel, poolRecap } from '@kickoff/core';
import {
  findCurrentRound,
  listMyRoundPicks,
  listPoolLogoVersions,
  listRecapRows,
  listRoundMatches,
} from '@kickoff/db';
import { BottomNav, EmptyState } from '@kickoff/ui';
import { redirect } from 'next/navigation';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { scheduleLiveRefresh } from '../../lib/live/index.ts';
import { AppLink, mainTabs } from '../../lib/nav.tsx';
import { groupByKickoff } from '../../lib/picks/view.ts';
import { poolHref } from '../../lib/pools/current.ts';
import { scoringRules } from '../../lib/pools/rules.ts';
import { loadPlayerSeason } from '../../lib/pools/server.ts';
import { withTeamLogos } from '../../lib/pools/team-logos.ts';
import { seasonOverView } from '../../lib/season-end/view.ts';
import { MainHeader } from '../_pool/MainHeader.tsx';
import { PageTitle } from '../_pool/PageTitle.tsx';
import styles from './picks.module.css';
import { PicksForm } from './PicksForm.tsx';
import { RulesButton } from './RulesButton.tsx';
import { SeasonOver } from './SeasonOver.tsx';

import type { Score, Tap } from '@kickoff/core';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My picks' };

/** "A", "A and B", "A, B and C". */
const listNames = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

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
  const [firstScoreLeague] = scoreLeagues;
  // Score leagues share one rule, so they share one block; each home/away league keeps its own.
  const ruleBlocks = [
    ...(firstScoreLeague
      ? [
          {
            poolName: listNames(scoreLeagues.map((p) => p.poolName)),
            rules: scoringRules(firstScoreLeague),
          },
        ]
      : []),
    ...tapLeagues.map((p) => ({ poolName: p.poolName, rules: scoringRules(p) })),
  ];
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
          view={seasonOverView(poolRecap(await listRecapRows(db, first.poolId)), first)}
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
    const [roundMatches, logos, mine] = await Promise.all([
      listRoundMatches(db, round.id),
      // A league's own team logos show to a player in that league alone. With more leagues, each
      // may have its own, so the shirts show.
      pools.length === 1 ? listPoolLogoVersions(db, first.poolId) : new Map<string, string>(),
      listMyRoundPicks(db, user.id, round.id),
    ]);
    const matches = withTeamLogos(roundMatches, first.poolId, logos);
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
        deadlineLabel={deadlineLabel(round.window, now, user.timeZone) ?? ''}
        locked={round.window.state === 'locked'}
        leagueNames={pools.map((p) => p.poolName)}
        tapLeagueNames={tapLeagues.map((p) => p.poolName)}
        scoreLeagueNames={scoreLeagues.map((p) => p.poolName)}
        groups={groupByKickoff(matches, user.timeZone)}
        heldTapMatchIds={mine.filter((pick) => pick.hasTap).map((pick) => pick.matchId)}
        heldScoreMatchIds={mine.filter((pick) => pick.hasScore).map((pick) => pick.matchId)}
        revealed={revealed}
        nav={tabBar}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <MainHeader user={{ name: user.name }} active="picks" bandBelow="phone" />
      <main className={styles.main}>
        <PageTitle
          title="My picks"
          badge={
            <RulesButton
              leagues={ruleBlocks}
              note={
                tapLeagues.length > 0 && scoreLeagues.length > 0
                  ? 'Your tap and your score are separate. Changing one never changes the other.'
                  : undefined
              }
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
