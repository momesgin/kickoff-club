import {
  findFirstJoined,
  listMyRoundPicks,
  listMyRoundStandings,
  listPoolLogoVersions,
  listRoundMatches,
  listSeasonRounds,
  listTeamLogoVersions,
} from '@kickoff/db';
import { BottomNav, EmptyState, Notice, PoolRow } from '@kickoff/ui';
import { notFound, redirect } from 'next/navigation';

import { requireUser } from '../../lib/auth/server.ts';
import { database } from '../../lib/db.ts';
import { refreshScoresForPage } from '../../lib/live/index.ts';
import { AppLink, mainTabs } from '../../lib/nav.tsx';
import { leagueOf, resultsHref } from '../../lib/pools/current.ts';
import { loadPlayerSeason } from '../../lib/pools/server.ts';
import { withTeamLogos } from '../../lib/pools/team-logos.ts';
import {
  noPicksNote,
  resultCards,
  resultsRound,
  roundDetail,
  roundPoints,
  summariseRounds,
  tapLeagueNotes,
} from '../../lib/results/view.ts';
import { MainHeader } from '../_pool/MainHeader.tsx';
import { PageTitle } from '../_pool/PageTitle.tsx';
import { LiveRefresh } from './LiveRefresh.tsx';
import { NoPicks } from './NoPicks.tsx';
import styles from './results.module.css';
import { ResultsMatches } from './ResultsMatches.tsx';
import { RoundPoints } from './RoundPoints.tsx';
import { RoundSwitcher } from './RoundSwitcher.tsx';

import type { RoundSummary } from '../../lib/results/view.ts';
import type { PickStyle, Score, Tap } from '@kickoff/core';

const resultsSubtitle = 'See how your picks did, matchweek by matchweek.';

/**
 * Results (#446): one round's matches with the player's own picks, shown once. On top, the
 * round's points from their score picks, the same in every score league, and a note for each home
 * or away league, which counts differently (#495). A round without the player's picks says why
 * instead (#593). How everyone picked lives in each league.
 * `roundNumber` comes from /results/<number>; without it, `resultsRound` chooses between the
 * latest results and the open round. Before the deadline, it says once that picks are sealed.
 */
export async function ResultsScreen({ roundNumber }: { roundNumber?: number }) {
  const user = await requireUser();
  // Brings scores up to date while a match is on, once a minute at most. The page only waits for it
  // when a match should be over but isn’t finished in our data.
  await refreshScoresForPage();
  const { db } = database();
  const now = new Date();
  const season = await loadPlayerSeason(user.id, now);
  if (!season) redirect('/leagues');
  const { pools } = season;
  const [first] = pools;
  // Results belongs to no league, so it shows no split; this only shapes the cards.
  const pickStyle: PickStyle = pools.some((pool) => pool.pickStyle === 'score')
    ? 'score'
    : 'home_away';

  const header = <MainHeader user={{ name: user.name }} active="results" bandBelow="phone" />;

  const seasonRounds = await listSeasonRounds(db, season.seasonId);
  const rounds = summariseRounds(seasonRounds, now);
  const round =
    roundNumber === undefined
      ? resultsRound(rounds, now)
      : rounds.find((candidate) => candidate.number === roundNumber);
  if (roundNumber !== undefined && round === undefined) notFound();

  if (!round) {
    return (
      <div className={styles.screen}>
        {header}
        <main className={[styles.main, styles.ownPicks].join(' ')}>
          <PageTitle title="Results" subtitle={resultsSubtitle} />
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
          active="results"
          linkAs={AppLink}
        />
      </div>
    );
  }

  const sealed = round.state === 'sealed';
  const [roundMatches, logos, ownLogos, standings, mine, joinedAt] = await Promise.all([
    listRoundMatches(db, round.id),
    // A league's own team logos only make sense when the player has one league. The teams' own
    // logos (#511) show in every league.
    pools.length === 1 ? listPoolLogoVersions(db, first.poolId) : new Map<string, string>(),
    listTeamLogoVersions(db),
    sealed ? [] : listMyRoundStandings(db, user.id, round.id),
    sealed ? [] : listMyRoundPicks(db, user.id, round.id),
    sealed ? null : findFirstJoined(db, user.id, season.seasonId),
  ]);
  const matches = withTeamLogos(roundMatches, first.poolId, logos, ownLogos);
  // The reveal job writes the round's tables once every pick in it is open.
  const revealed = standings.length > 0;
  // A player in a score league sees their scores; taps only show for a player in no score league,
  // since a home/away league reads Home or Away from the score (#495).
  const myTaps = new Map<string, Tap>();
  const myScores = new Map<string, Score>();
  for (const pick of mine) {
    if (pick.side) myTaps.set(pick.matchId, pick.side);
    if (pick.score) myScores.set(pick.matchId, pick.score);
  }
  const hasTapLeague = pools.some((pool) => pool.pickStyle === 'home_away');
  const hasScoreLeague = pools.some((pool) => pool.pickStyle === 'score');

  const noPicks = noPicksNote({
    round,
    picked: mine.length,
    joinedAt,
    roundLabel: first.roundLabel.toLowerCase(),
  });

  const groups = resultCards({
    round,
    matches,
    pickStyle,
    revealed,
    // The note says it once, so the cards don't each repeat that there is no pick.
    ...(!noPicks && hasTapLeague && !hasScoreLeague && { myTaps }),
    ...(!noPicks && hasScoreLeague && { myScores }),
    timeZone: user.timeZone,
  });
  const summary = revealed ? roundPoints(groups) : undefined;
  const counted = matches.filter((match) => match.status === 'finished').length;
  const notes = tapLeagueNotes(pools, standings, counted);

  const name = (summary: RoundSummary) => `${first.roundLabel} ${String(summary.number)}`;
  const link = (summary: RoundSummary | undefined) =>
    summary && { href: resultsHref(summary.number), label: name(summary) };
  const index = rounds.indexOf(round);

  return (
    <div className={styles.screen}>
      {header}
      <main className={[styles.main, styles.ownPicks].join(' ')}>
        <PageTitle title="Results" subtitle={resultsSubtitle} />
        <div className={styles.roundSwitcher}>
          <RoundSwitcher
            title={name(round)}
            state={round.state}
            currentId={round.id}
            previous={link(rounds[index - 1])}
            next={link(rounds[index + 1])}
            roundLabel={first.roundLabel}
            rounds={rounds.toReversed().map((summary) => ({
              id: summary.id,
              label: name(summary),
              href: resultsHref(summary.number),
              // Who won a round depends on the league, so the list only gives its day and state.
              detail: roundDetail(summary, {}, user.timeZone),
            }))}
          />
        </div>

        <div className={styles.columns}>
          {(noPicks !== undefined || summary !== undefined || notes.length > 0) && (
            <div className={styles.leagues}>
              {noPicks && <NoPicks text={noPicks} />}
              {summary && (
                <RoundPoints summary={summary} roundLabel={first.roundLabel.toLowerCase()} />
              )}
              {notes.length > 0 && (
                <ul className={styles.leagueList} aria-label="Home or Away leagues">
                  {notes.map((note) => {
                    const pool = pools.find((candidate) => candidate.poolId === note.poolId);
                    return (
                      <li key={note.poolId}>
                        <PoolRow
                          name={note.name}
                          meta={note.meta}
                          href={note.href}
                          {...(pool && { logo: leagueOf(pool).logo })}
                          linkAs={AppLink}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
          <section
            className={styles.results}
            {...(sealed || noPicks
              ? { 'aria-label': 'Matches' }
              : { 'aria-labelledby': 'your-picks' })}
          >
            {sealed && <Notice kind="info">Picks are sealed until kickoff.</Notice>}
            {!sealed && !noPicks && (
              <h2 id="your-picks" className={styles.overline}>
                Your picks
              </h2>
            )}
            <ResultsMatches groups={groups} />
          </section>
        </div>
      </main>
      <BottomNav className={styles.bottomNav} items={mainTabs} active="results" linkAs={AppLink} />
      {round.state === 'live' && <LiveRefresh />}
      {round.nextKickoff && <LiveRefresh from={round.nextKickoff.getTime()} />}
    </div>
  );
}
