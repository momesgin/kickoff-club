import { listPoolStandings, listSeasonRounds } from '@kickoff/db';
import { Badge, BottomNav, EmptyState, SeasonTable } from '@kickoff/ui';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { scheduleLiveRefresh } from '../../../../lib/live/index.ts';
import { AppLink, playerTabs } from '../../../../lib/nav.tsx';
import { switcherOf } from '../../../../lib/pools/current.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { summariseRounds } from '../../../../lib/results/view.ts';
import { seasonSoFar, seasonTable, updatedAgo } from '../../../../lib/table/view.ts';
import { PoolHeader } from '../../../_pool/PoolHeader.tsx';
import { LiveRefresh } from '../results/LiveRefresh.tsx';
import styles from './table.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Season table' };

/** The season table (Penpot `phone / table`, `desktop / table`). */
export default async function TablePage({ params }: PageProps<'/pools/[poolId]/table'>) {
  const user = await requireUser();
  // While a match is on, brings scores up to date after this page is sent (once a minute at most).
  scheduleLiveRefresh();
  const { db } = database();
  const now = new Date();
  const { pools, pool } = await loadPool(user.id, (await params).poolId);

  const [seasonRounds, standings] = await Promise.all([
    listSeasonRounds(db, pool.seasonId),
    listPoolStandings(db, pool.poolId),
  ]);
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
  const caption = roundName ? `Season table after ${roundName}` : 'Season table';

  return (
    <div className={styles.screen}>
      <PoolHeader user={{ name: user.name }} {...switcherOf(pools, pool)} active="table" />
      <main className={styles.main}>
        <div className={styles.band}>
          <div className={styles.heading}>
            <h1 className={styles.title}>Season table</h1>
            {latest?.live === true && (
              <Badge kind="danger" className={styles.badge}>
                Live
              </Badge>
            )}
          </div>
          {latest && (
            <p className={styles.status}>
              {latest.live
                ? `Includes ${roundName ?? ''} so far · updated ${updatedAgo(latest.updatedAt, now)}`
                : `After ${roundName ?? ''}`}
            </p>
          )}
        </div>

        <div className={styles.columns}>
          <div className={styles.tableColumn}>
            {table.rows.length === 0 ? (
              <EmptyState
                icon="clock"
                heading="No table yet"
                body="The table fills in once the first round’s picks open at kickoff."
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
