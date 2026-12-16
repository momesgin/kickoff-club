import { isSeasonOver } from '@kickoff/core';
import {
  listActiveMembers,
  listPoolActivity,
  listPoolStandings,
  listSeasonRounds,
} from '@kickoff/db';
import { Badge, BottomNav, EmptyState, SeasonTable } from '@kickoff/ui';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { scheduleLiveRefresh } from '../../../../lib/live/index.ts';
import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { pointChangeKinds, pointChanges } from '../../../../lib/pools/activity.ts';
import { poolHref, switcherOf } from '../../../../lib/pools/current.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { summariseRounds } from '../../../../lib/results/view.ts';
import {
  seasonSoFar,
  seasonTable,
  startingPointsRows,
  updatedAgo,
} from '../../../../lib/table/view.ts';
import { PageTitle } from '../../../_pool/PageTitle.tsx';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import { LiveRefresh } from '../results/LiveRefresh.tsx';
import styles from './table.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Season table' };

/**
 * The season table (Penpot `phone / table`, `desktop / table`), with each player's starting
 * points in their own card when the admin set some (#443).
 */
export default async function TablePage({ params }: PageProps<'/pools/[poolId]/table'>) {
  const user = await requireUser();
  // While a match is on, brings scores up to date after this page is sent (once a minute at most).
  scheduleLiveRefresh();
  const { db } = database();
  const now = new Date();
  const { pools, pool } = await loadPool(user.id, (await params).poolId);

  const [seasonRounds, standings, changeEntries, members] = await Promise.all([
    listSeasonRounds(db, pool.seasonId),
    listPoolStandings(db, pool.poolId),
    // One more than the card shows, to know whether to offer the full list.
    listPoolActivity(db, pool.poolId, { kinds: pointChangeKinds, limit: 4 }),
    listActiveMembers(db, pool.poolId),
  ]);
  const starting = startingPointsRows(members, pool.membershipId);
  const changes = pointChanges(changeEntries.slice(0, 3), pool.roundLabel, user.timeZone);
  const rounds = summariseRounds(seasonRounds, now);
  const table = seasonTable({ standings, rounds, you: pool.membershipId });
  const season = seasonSoFar({
    standings,
    rounds,
    matchesPlayed: new Map(
      seasonRounds.map((round) => [
        round.id,
        round.matches.filter((match) => match.status === 'finished').length,
      ]),
    ),
    you: pool.membershipId,
    roundLabel: pool.roundLabel,
  });
  const maxPerWeek = Math.max(1, ...seasonRounds.map((round) => round.matches.length));
  const latest = table.latest;
  const roundName = latest && `${pool.roundLabel} ${String(latest.number)}`;
  const caption = isSeasonOver(seasonRounds)
    ? 'Final table'
    : roundName
      ? `Season table after ${roundName}`
      : 'Season table';

  return (
    <div className={styles.screen}>
      <PoolHeader
        user={{ name: user.name }}
        {...switcherOf(pools, pool)}
        active="table"
        bandBelow="phone"
      />
      <main className={styles.main}>
        <PageTitle
          title="Table"
          className={styles.band}
          badge={latest?.live === true && <Badge kind="danger">Live</Badge>}
          aside={
            latest &&
            (latest.live
              ? `updated ${updatedAgo(latest.updatedAt, now)}`
              : `After ${roundName ?? ''}`)
          }
        />

        <div className={styles.columns}>
          <div className={styles.tableColumn}>
            {table.rows.length === 0 ? (
              <EmptyState
                icon="clock"
                heading="No table yet"
                body={`The table fills in once the first round’s picks open at kickoff.${starting.length > 0 ? ' Starting points are already set, and every total begins from them.' : ''}`}
              />
            ) : (
              <>
                <SeasonTable
                  className={styles.phoneOnly}
                  rows={table.rows}
                  caption={caption}
                  maxPerWeek={maxPerWeek}
                />
                <SeasonTable
                  className={styles.wideOnly}
                  rows={table.rows}
                  caption={caption}
                  maxPerWeek={maxPerWeek}
                  showRound
                  showGap
                />
                <p className={styles.note}>
                  Last 5 shows each player’s points in their last five rounds. Ties share the place.
                </p>
              </>
            )}
            {changes.length > 0 && (
              <section className={styles.card} aria-labelledby="changes">
                <h2 id="changes" className={styles.cardTitle}>
                  Admin changes to the table
                </h2>
                <ul className={styles.changes}>
                  {changes.map((change) => (
                    <li key={change.id} className={styles.change}>
                      <p className={styles.changeText} dir="auto">
                        {change.sentence}
                      </p>
                      <time className={styles.small} dateTime={change.dateTime}>
                        {change.date}
                      </time>
                    </li>
                  ))}
                </ul>
                <p className={styles.small}>Only the admin can make these changes.</p>
                {changeEntries.length > changes.length && (
                  <AppLink
                    href={poolHref(pool.poolId, 'table', '/changes')}
                    className={styles.link}
                  >
                    See all
                  </AppLink>
                )}
              </section>
            )}
          </div>

          <aside className={styles.side} aria-label="About this season">
            {pool.prizeNote !== null && (
              <section className={styles.card}>
                <h2 className={styles.overline}>Prize</h2>
                <p className={styles.prize} dir="auto">
                  {pool.prizeNote}
                </p>
                <p className={styles.small}>
                  Set by the admin. The app doesn’t hold any money.
                  {season.toGo > 0 &&
                    ` ${String(season.toGo)} ${season.toGo === 1 ? 'round' : 'rounds'} to go.`}
                </p>
              </section>
            )}
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Season so far</h2>
              <dl className={styles.facts}>
                {season.facts.map((fact) => (
                  <div key={fact.label} className={styles.fact}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            {starting.length > 0 && (
              <section className={styles.card} aria-labelledby="starting">
                <h2 id="starting" className={styles.cardTitle}>
                  Starting points
                </h2>
                <dl className={styles.facts}>
                  {starting.map((row) => (
                    <div key={row.id} className={styles.fact}>
                      <dt dir="auto">{row.you ? `${row.name} (you)` : row.name}</dt>
                      <dd>{`${String(row.points)} ${row.points === 1 ? 'pt' : 'pts'}`}</dd>
                    </div>
                  ))}
                </dl>
                <p className={styles.small}>
                  Points from before the league moved to the app, set by the admin. They are part of
                  every total.
                </p>
              </section>
            )}
          </aside>
        </div>
      </main>
      <BottomNav
        className={styles.bottomNav}
        items={playerTabs(pool.poolId, pool.role !== 'player')}
        active="table"
        linkAs={AppLink}
      />
      {latest?.live === true && <LiveRefresh />}
    </div>
  );
}
