import { listPlayerPools, listPoolStandings, listSeasonRounds } from '@kickoff/db';
import { AppHeader, Badge, BottomNav, EmptyState, SeasonTable } from '@kickoff/ui';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { AppLink, playerTabs } from '../../lib/nav.tsx';
import { summariseRounds } from '../../lib/results/view.ts';
import { seasonSoFar, seasonTable, updatedAgo } from '../../lib/table/view.ts';
import { LiveRefresh } from '../results/LiveRefresh.tsx';
import styles from './table.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Season table' };

/** The season table (Penpot `phone / table`, `desktop / table`). */
export default async function TablePage() {
  const user = await requireUser();
  const { db } = database();
  const now = new Date();
  const [pool] = await listPlayerPools(db, user.id);

  const avatar = { name: user.name, href: '/profile' };
  if (!pool) {
    return (
      <div className={styles.screen}>
        <AppHeader variant="home" user={avatar} linkAs={AppLink} />
        <main className={styles.main}>
          <h1 className={styles.title}>Season table</h1>
          <EmptyState
            heading="No pool yet"
            body="Ask your pool’s admin for the invite link. Once you join, the table shows up here."
          />
        </main>
      </div>
    );
  }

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
      <AppHeader
        poolName={pool.poolName}
        user={avatar}
        tabs={playerTabs}
        active="table"
        linkAs={AppLink}
      />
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
      <BottomNav className={styles.bottomNav} items={playerTabs} active="table" linkAs={AppLink} />
      {latest?.live === true && <LiveRefresh />}
    </div>
  );
}
