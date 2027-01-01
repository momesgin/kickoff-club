import {
  PAGE_SIZE,
  aroundWindow,
  clampPage,
  isSeasonOver,
  pageCount,
  pageOffset,
} from '@kickoff/core';
import {
  findMostCorrect,
  findSeasonTableRow,
  listActiveMembers,
  listMemberStandings,
  listPoolActivity,
  listScoredRounds,
  listSeasonRounds,
  listSeasonTablePage,
  listStandingsOf,
} from '@kickoff/db';
import { Badge, BottomNav, EmptyState, Pager, SeasonTable } from '@kickoff/ui';

import { offersAssistant } from '../../../../lib/assistant/server.ts';
import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { refreshScoresForPage } from '../../../../lib/live/index.ts';
import { AppLink, mainTabs } from '../../../../lib/nav.tsx';
import { pageLabel, pagerLinks } from '../../../../lib/paging.ts';
import { pointChangeKinds, pointChanges } from '../../../../lib/pools/activity.ts';
import { compareHref, leagueMeta, leagueOf, poolHref } from '../../../../lib/pools/current.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { countsRound } from '../../../../lib/pools/start.ts';
import { summariseRounds } from '../../../../lib/results/view.ts';
import { tableRefresh } from '../../../../lib/table/live.ts';
import {
  formRounds,
  seasonSoFar,
  seasonTable,
  startingPointsRows,
  startingTable,
  updatedAgo,
} from '../../../../lib/table/view.ts';
import { LeagueBand } from '../../../_pool/LeagueBand.tsx';
import { MainHeader } from '../../../_pool/MainHeader.tsx';
import { LiveRefresh } from '../../../results/LiveRefresh.tsx';
import { CompareLink, ComparePopup } from '../compare/[membershipId]/ComparePopup.tsx';
import { AssistantButton } from '../manage/assistant/AssistantButton.tsx';
import { PicksPanel } from './PicksPanel.tsx';
import styles from './table.module.css';
import { TableNote } from './TableNote.tsx';

import type { StandingRow } from '@kickoff/ui';
import type { Route } from 'next';

/**
 * The season table (Penpot `phone / table`, `desktop / table`), with each player's starting
 * points in their own card when the admin set some (#443). A big league shows 50 rows a page,
 * with your own place under them when you are on another page (#449). From 68.75rem a round's
 * picks sit beside the table, in line with its rows, and the season's facts run across the top
 * (#723).
 *
 * `behind` draws the page under the Manage popup (#723): no score refresh or live reload, and the
 * caller makes it inert. It is drawn again with Manage after every save, so it stays up to date.
 */
export async function TableScreen({
  poolId,
  page: requested,
  roundNumber,
  behind = false,
}: {
  readonly poolId: string;
  /** From `?page=`. */
  readonly page?: number;
  /** The round the Picks panel shows, from `?round=`. */
  readonly roundNumber?: number;
  readonly behind?: boolean;
}) {
  const user = await requireUser();
  // Brings scores up to date while a match is on, once a minute at most. The page only waits for it
  // when a match should be over but isn’t finished in our data.
  if (!behind) await refreshScoresForPage();
  const { db } = database();
  const now = new Date();
  const { pool, pools } = await loadPool(user.id, poolId);
  // A score league's table has Exact and Result columns (#469).
  const scoreLeague = pool.pickStyle === 'score';

  const scored = await listScoredRounds(db, pool.poolId);
  const latestRound = scored.at(-1);
  const pages = pageCount(latestRound?.players ?? 0);
  const page = clampPage(requested ?? 1, pages);

  const [seasonRounds, changeEntries, members, best, mine, pageRows, myRow] = await Promise.all([
    listSeasonRounds(db, pool.seasonId),
    // One more than the card shows, to know whether to offer the full list.
    listPoolActivity(db, pool.poolId, { kinds: pointChangeKinds, limit: 4 }),
    listActiveMembers(db, pool.poolId, { withStartingPoints: true }),
    findMostCorrect(db, pool.poolId),
    listMemberStandings(db, pool.poolId, pool.membershipId),
    latestRound
      ? listSeasonTablePage(db, pool.poolId, latestRound.roundId, {
          limit: PAGE_SIZE,
          offset: pageOffset(page),
        })
      : [],
    latestRound && findSeasonTableRow(db, pool.poolId, latestRound.roundId, pool.membershipId),
  ]);
  const around = aroundWindow({ position: myRow?.position, page });
  const aroundRows =
    latestRound && around
      ? await listSeasonTablePage(db, pool.poolId, latestRound.roundId, around)
      : [];
  const history = await listStandingsOf(
    db,
    pool.poolId,
    formRounds(scored),
    [...pageRows, ...aroundRows].map((row) => row.membershipId),
  );
  const starting = startingPointsRows(members, pool.membershipId);
  // Before the first round is scored, the table shows everyone's starting points (#509).
  const beforeFirstRound =
    latestRound === undefined && starting.length > 0
      ? startingTable(await listActiveMembers(db, pool.poolId), pool.membershipId)
      : [];
  const changes = pointChanges(changeEntries.slice(0, 3), user.timeZone);
  const rounds = summariseRounds(seasonRounds, now);
  // Reloads while a result can still move the table, and from the next kickoff (#535).
  const refresh = tableRefresh(seasonRounds, now);
  const table = seasonTable({
    scored,
    rows: pageRows,
    aroundYou: aroundRows,
    history,
    rounds,
    you: pool.membershipId,
  });
  const season = seasonSoFar({
    scoredRounds: scored.length,
    best,
    mine,
    rounds: rounds.filter((round) => countsRound(pool, round.number)),
    matchesPlayed: new Map(
      seasonRounds.map((round) => [
        round.id,
        round.matches.filter((match) => match.status === 'finished').length,
      ]),
    ),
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

  // Under the Manage popup the assistant is Manage's own.
  const assistant = !behind && offersAssistant(pool.role);
  const tableHref = poolHref(pool.poolId, 'table');
  // The Picks panel's arrows keep the page of the table you are on.
  const roundHref = (number: number): Route =>
    `${tableHref}?${page > 1 ? `page=${String(page)}&` : ''}round=${String(number)}` as Route;
  const shownRows = beforeFirstRound.length > 0 ? beforeFirstRound : table.rows;
  const panelRows = (rows: readonly StandingRow[]) =>
    rows.map((row) => ({ id: row.id, name: row.name, ...(row.you === true && { you: true }) }));

  // Every name but your own opens the comparison of you with them (#597).
  const linked = (rows: readonly StandingRow[]) =>
    rows.map((row) =>
      row.you === true ? row : { ...row, href: compareHref(pool.poolId, row.id) },
    );

  return (
    <div className={styles.screen}>
      <MainHeader user={{ name: user.name }} active="leagues" bandBelow="phone" />
      <main className={[styles.main, assistant && styles.withAssistant].filter(Boolean).join(' ')}>
        <LeagueBand
          league={leagueOf(pool)}
          active="table"
          width="side"
          wideTabs={false}
          leagues={pools}
          meta={leagueMeta({ players: members.length, pickStyle: pool.pickStyle, role: pool.role })}
          badge={latest?.live === true && <Badge kind="danger">Live</Badge>}
          aside={
            latest &&
            (latest.live
              ? `updated ${updatedAgo(latest.updatedAt, now)}`
              : `After ${roundName ?? ''}`)
          }
        />

        <dl className={[styles.strip, styles.sideOnly].join(' ')} aria-label="Season so far">
          {season.facts.map((fact) => (
            <div key={fact.label} className={styles.stripFact}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.columns}>
          <div className={styles.tableColumn}>
            <h2 className={[styles.panelHead, styles.panelTitle, styles.sideOnly].join(' ')}>
              Table
            </h2>
            <ComparePopup poolId={pool.poolId}>
              {beforeFirstRound.length > 0 ? (
                <>
                  <SeasonTable
                    className={styles.phoneOnly}
                    rows={linked(beforeFirstRound)}
                    linkAs={CompareLink}
                    caption="Starting points"
                    maxPerWeek={maxPerWeek}
                    compact
                  />
                  <SeasonTable
                    className={[styles.wideOnly, styles.untilSide].join(' ')}
                    rows={linked(beforeFirstRound)}
                    linkAs={CompareLink}
                    caption="Starting points"
                    maxPerWeek={maxPerWeek}
                    showGap
                  />
                  <SeasonTable
                    className={styles.sideOnly}
                    rows={linked(beforeFirstRound)}
                    linkAs={CompareLink}
                    caption="Starting points"
                    maxPerWeek={maxPerWeek}
                    showGap
                    aligned
                  />
                  <p className={styles.note}>
                    Starting points from before the league moved to the app, set by the admin. Every
                    total begins from them, and the table moves once the first round’s picks open at
                    kickoff.
                  </p>
                </>
              ) : table.rows.length === 0 ? (
                <EmptyState
                  icon="clock"
                  heading="No table yet"
                  body={`The table fills in once ${pool.startsFromRound === null ? 'the first round' : `${pool.roundLabel} ${String(pool.startsFromRound)}`}’s picks open at kickoff.${starting.length > 0 ? ' Starting points are already set, and every total begins from them.' : ''}`}
                />
              ) : (
                <>
                  <SeasonTable
                    className={styles.phoneOnly}
                    rows={linked(table.rows)}
                    linkAs={CompareLink}
                    aroundYou={linked(table.aroundYou)}
                    caption={caption}
                    maxPerWeek={maxPerWeek}
                    showCounts={scoreLeague}
                    compact
                  />
                  <SeasonTable
                    className={[styles.wideOnly, styles.untilSide].join(' ')}
                    rows={linked(table.rows)}
                    linkAs={CompareLink}
                    aroundYou={linked(table.aroundYou)}
                    caption={caption}
                    maxPerWeek={maxPerWeek}
                    showRound
                    showGap
                    showCounts={scoreLeague}
                  />
                  {/* The week's points and the counts sit in the Picks panel beside it. */}
                  <SeasonTable
                    className={styles.sideOnly}
                    rows={linked(table.rows)}
                    linkAs={CompareLink}
                    aroundYou={linked(table.aroundYou)}
                    caption={caption}
                    maxPerWeek={maxPerWeek}
                    showGap
                    aligned
                  />
                  {pages > 1 && latestRound && (
                    <Pager
                      label={pageLabel(page, latestRound.players)}
                      aria-label="Table pages"
                      linkAs={AppLink}
                      {...pagerLinks(tableHref, page, pages)}
                    />
                  )}
                  <TableNote scoreLeague={scoreLeague} />
                </>
              )}
            </ComparePopup>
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

          {shownRows.length > 0 && (
            <PicksPanel
              className={styles.sideOnly}
              pool={pool}
              userId={user.id}
              timeZone={user.timeZone}
              rounds={rounds}
              scored={scored}
              {...(roundNumber !== undefined && { roundNumber })}
              rows={panelRows(shownRows)}
              aroundYou={beforeFirstRound.length > 0 ? [] : panelRows(table.aroundYou)}
              href={roundHref}
            />
          )}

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
            <section className={[styles.card, styles.untilSide].join(' ')}>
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
            {starting.length > 0 && beforeFirstRound.length === 0 && (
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
                  Points from outside the app, set by the admin. They are part of every total.
                </p>
              </section>
            )}
          </aside>
        </div>
      </main>
      <div className={styles.bottomBar}>
        {assistant && <AssistantButton poolId={pool.poolId} poolName={pool.poolName} />}
        <BottomNav items={mainTabs} active="leagues" linkAs={AppLink} />
      </div>
      {!behind &&
        (refresh.on ? (
          <LiveRefresh />
        ) : (
          refresh.nextKickoff && <LiveRefresh from={refresh.nextKickoff.getTime()} />
        ))}
    </div>
  );
}
