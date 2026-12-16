import { deadlineLabel, poolRecap, sidesToOffer } from '@kickoff/core';
import {
  findCurrentRound,
  findFirstDrawJoin,
  isSeasonFinished,
  listMyRoundPicks,
  listPoolLogoVersions,
  listRecapRows,
  listRoundMatches,
} from '@kickoff/db';
import { BottomNav, EmptyState } from '@kickoff/ui';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { scheduleLiveRefresh } from '../../../../lib/live/index.ts';
import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { groupByKickoff } from '../../../../lib/picks/view.ts';
import { poolHref, switcherOf } from '../../../../lib/pools/current.ts';
import { scoringRules } from '../../../../lib/pools/rules.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { withTeamLogos } from '../../../../lib/pools/team-logos.ts';
import { seasonOverView } from '../../../../lib/season-end/view.ts';
import { PageTitle } from '../../../_pool/PageTitle.tsx';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import styles from './picks.module.css';
import { PicksForm } from './PicksForm.tsx';
import { RulesButton } from './RulesButton.tsx';
import { SeasonOver } from './SeasonOver.tsx';

import type { Side } from '@kickoff/core';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My picks' };

export default async function MyPicksPage({ params }: PageProps<'/pools/[poolId]/picks'>) {
  const user = await requireUser();
  // While a match is on, brings scores up to date after this page is sent (once a minute at most).
  scheduleLiveRefresh();
  const { db } = database();
  const now = new Date();
  const { pools, pool } = await loadPool(user.id, (await params).poolId);
  const [round, seasonOver] = await Promise.all([
    findCurrentRound(db, pool.seasonId, now),
    isSeasonFinished(db, pool.seasonId),
  ]);

  const header = (
    <PoolHeader
      user={{ name: user.name }}
      {...switcherOf(pools, pool)}
      active="picks"
      bandBelow="phone"
    />
  );

  // The tab bar sits under the submit bar when there is one (see PicksForm), else on its own.
  const tabBar = (
    <BottomNav
      className={styles.bottomNav}
      items={playerTabs(pool.poolId, pool.role !== 'player')}
      active="picks"
      linkAs={AppLink}
    />
  );
  let nav: typeof tabBar | undefined = tabBar;
  let content;
  if (seasonOver) {
    const recap = poolRecap(await listRecapRows(db, pool.poolId));
    content = (
      <SeasonOver view={seasonOverView(recap, pool)} tableHref={poolHref(pool.poolId, 'table')} />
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
    const [roundMatches, logos, mine, firstDrawJoin] = await Promise.all([
      listRoundMatches(db, round.id),
      listPoolLogoVersions(db, pool.poolId),
      listMyRoundPicks(db, user.id, round.id),
      findFirstDrawJoin(db, user.id, pool.seasonId),
    ]);
    // One pick counts in every pool of the season, so the buttons fit the pool that allows the
    // most sides (#445).
    const seasonPools = pools.filter((p) => p.seasonId === pool.seasonId);
    const threeSides = sidesToOffer(seasonPools.map((p) => p.pickStyle)).length === 3;
    const matches = withTeamLogos(roundMatches, pool.poolId, logos);
    const revealed: Record<string, Side> = {};
    for (const pick of mine) if (pick.side) revealed[pick.matchId] = pick.side;

    content = (
      <PicksForm
        userId={user.id}
        membershipId={pool.membershipId}
        roundId={round.id}
        title={`${pool.roundLabel} ${String(round.number)}`}
        deadline={round.window.deadline.toISOString()}
        deadlineLabel={deadlineLabel(round.window, now, user.timeZone) ?? ''}
        locked={round.window.state === 'locked'}
        format={threeSides ? 'home-draw-away' : 'home-away'}
        drawAsAwayPools={seasonPools
          .filter((p) => p.pickStyle === 'home_away')
          .map((p) => p.poolName)}
        checkMatchIds={
          firstDrawJoin === null
            ? []
            : mine
                .filter((pick) => pick.side === null && pick.updatedAt < firstDrawJoin)
                .map((pick) => pick.matchId)
        }
        groups={groupByKickoff(matches, user.timeZone)}
        sealedMatchIds={mine.map((pick) => pick.matchId)}
        revealed={revealed}
        nav={tabBar}
      />
    );
  }

  return (
    <div className={styles.screen}>
      {header}
      <main className={styles.main}>
        <PageTitle
          title="My picks"
          badge={<RulesButton poolName={pool.poolName} rules={scoringRules(pool)} />}
          sameOnWide
        />
        {content}
      </main>
      {nav}
    </div>
  );
}
