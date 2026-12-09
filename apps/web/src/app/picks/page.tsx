import { deadlineLabel } from '@kickoff/core';
import { findCurrentRound, listMyRoundPicks, listPlayerPools, listRoundMatches } from '@kickoff/db';
import { AppHeader, BottomNav, EmptyState } from '@kickoff/ui';
import { cookies } from 'next/headers';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { AppLink, playerTabs } from '../../lib/nav.tsx';
import { sealedNoticeCookie } from '../../lib/picks/notice.ts';
import { groupByKickoff } from '../../lib/picks/view.ts';
import styles from './picks.module.css';
import { PicksForm } from './PicksForm.tsx';

import type { Side } from '@kickoff/core';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My picks' };

export default async function MyPicksPage() {
  const user = await requireUser();
  const { db } = database();
  const now = new Date();
  // The pool switcher arrives with pools and admin; until then, the first pool.
  const [pool] = await listPlayerPools(db, user.id);
  const round = pool ? await findCurrentRound(db, pool.seasonId, now) : null;

  const header = pool ? (
    <AppHeader
      poolName={pool.poolName}
      user={{ name: user.name, href: '/profile' }}
      tabs={playerTabs}
      active="picks"
      linkAs={AppLink}
    />
  ) : (
    <AppHeader variant="home" user={{ name: user.name, href: '/profile' }} linkAs={AppLink} />
  );

  // The tab bar sits under the submit bar when there is one (see PicksForm), else on its own.
  const tabBar = pool && (
    <BottomNav className={styles.bottomNav} items={playerTabs} active="picks" linkAs={AppLink} />
  );
  let nav = tabBar;
  let content;
  if (!pool) {
    content = (
      <EmptyState
        className={styles.empty}
        heading="No pool yet"
        body="Ask your pool’s admin for the invite link. Once you join, this week’s matches show up here."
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
    const [matches, mine, cookieStore] = await Promise.all([
      listRoundMatches(db, round.id),
      listMyRoundPicks(db, pool.membershipId, round.id),
      cookies(),
    ]);
    const revealed: Record<string, Side> = {};
    for (const pick of mine) if (pick.side) revealed[pick.matchId] = pick.side;

    content = (
      <PicksForm
        membershipId={pool.membershipId}
        roundId={round.id}
        title={`${pool.roundLabel} ${String(round.number)}`}
        deadline={round.window.deadline.toISOString()}
        deadlineLabel={deadlineLabel(round.window, now, user.timeZone) ?? ''}
        locked={round.window.state === 'locked'}
        format={pool.pickStyle === 'home_draw_away' ? 'home-draw-away' : 'home-away'}
        groups={groupByKickoff(matches, user.timeZone)}
        sealedMatchIds={mine.map((pick) => pick.matchId)}
        revealed={revealed}
        showSealedNotice={cookieStore.get(sealedNoticeCookie)?.value !== 'hidden'}
        nav={tabBar}
      />
    );
  }

  return (
    <div className={styles.screen}>
      {header}
      <main className={styles.main}>
        <h1 className={styles.visuallyHidden}>My picks</h1>
        {content}
      </main>
      {nav}
    </div>
  );
}
