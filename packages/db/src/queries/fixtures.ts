import { and, eq, inArray, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches, results, type matchStatus } from '../schema/matches.ts';
import { teams } from '../schema/teams.ts';

import type { Database } from '../database.ts';

type MatchStatus = (typeof matchStatus.enumValues)[number];

/** A score, home goals first. */
export interface MatchScore {
  readonly home: number;
  readonly away: number;
}

/** Where a live match's clock is. "45+2" is minute 45 with 2 added minutes. */
export interface MatchClock {
  readonly minute: number | null;
  readonly addedMinutes: number | null;
  /** Play is paused, e.g. at half-time. */
  readonly paused: boolean;
}

/** What a sync knows about a match right now. */
export interface MatchUpdate {
  readonly externalId: string;
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
  /** The latest score: live while it's played, final once finished, null before kickoff. */
  readonly score: MatchScore | null;
  /** The clock while it's live. Left out by syncs that don't track it; null when unknown. */
  readonly clock?: MatchClock | null;
  /**
   * For a live match: whether the live scores source says it's over (#743). Left out when nobody
   * can say, which keeps what we have.
   */
  readonly ended?: boolean;
  /**
   * The score comes from the slower provider because the live scores source gave none, so it may be
   * older than the one we have.
   */
  readonly behind?: boolean;
}

/** How long a newer score is kept over a lower one from a provider that may be behind. */
const BEHIND_MS = 10 * 60_000;

const NO_CLOCK: MatchClock = { minute: null, addedMinutes: null, paused: false };

/** A competition's season as the fixtures provider describes it, already in our terms. */
export interface SeasonFixtures {
  readonly competition: {
    readonly externalId: string;
    readonly slug: string;
    readonly name: string;
    /** The name of the league Kickoff Club runs for each season, e.g. `EPL` (#450). */
    readonly shortName?: string | null;
    readonly roundLabel: string;
  };
  readonly season: {
    readonly externalId: string;
    readonly name: string;
    /** `YYYY-MM-DD`. */
    readonly startsOn: string;
    readonly endsOn: string;
  };
  readonly teams: readonly {
    readonly externalId: string;
    readonly name: string;
    readonly shortName: string;
    readonly code: string;
    readonly mainColour: string;
    readonly backupColour: string;
  }[];
  readonly matches: readonly (MatchUpdate & {
    readonly round: number;
    readonly homeTeamExternalId: string;
    readonly awayTeamExternalId: string;
  })[];
}

/** A match whose kickoff time, status or score changed in this sync. */
export interface FixtureChange {
  readonly externalId: string;
  readonly round: number;
  readonly kickoffAt: { readonly from: Date; readonly to: Date } | null;
  readonly status: { readonly from: MatchStatus; readonly to: MatchStatus } | null;
  readonly score: { readonly from: MatchScore | null; readonly to: MatchScore | null } | null;
  /** Set when the live scores source ended a live match, or took that back. */
  readonly ended?: boolean;
}

export interface SaveFixturesResult {
  readonly teams: number;
  readonly rounds: number;
  readonly matchesAdded: number;
  readonly changes: readonly FixtureChange[];
}

/**
 * Writes a season's competition, teams, rounds and matches, matching rows to the provider by
 * `external_id`, so running it again only applies what changed. All or nothing: it runs in one
 * transaction, so a failed sync never leaves half a season behind.
 *
 * Scores are saved too, so a correction the live sync missed is picked up within hours.
 */
export const saveSeasonFixtures = async (
  db: Database,
  input: SeasonFixtures,
): Promise<SaveFixturesResult> =>
  db.transaction(async (tx) => {
    const [competition] = await tx
      .insert(competitions)
      .values(input.competition)
      .onConflictDoUpdate({
        target: competitions.externalId,
        set: {
          name: input.competition.name,
          shortName: input.competition.shortName ?? null,
          roundLabel: input.competition.roundLabel,
        },
      })
      .returning({ id: competitions.id });
    const competitionId = must(competition).id;

    const [season] = await tx
      .insert(seasons)
      .values({ ...input.season, competitionId })
      .onConflictDoUpdate({
        target: seasons.externalId,
        set: {
          name: input.season.name,
          startsOn: input.season.startsOn,
          endsOn: input.season.endsOn,
        },
      })
      .returning({ id: seasons.id });
    const seasonId = must(season).id;

    const teamIds = new Map<string, string>();
    if (input.teams.length > 0) {
      const saved = await tx
        .insert(teams)
        .values([...input.teams])
        .onConflictDoUpdate({
          target: teams.externalId,
          set: {
            name: sql`excluded.name`,
            shortName: sql`excluded.short_name`,
            code: sql`excluded.code`,
            mainColour: sql`excluded.main_colour`,
            backupColour: sql`excluded.backup_colour`,
          },
        })
        .returning({ id: teams.id, externalId: teams.externalId });
      for (const team of saved) if (team.externalId) teamIds.set(team.externalId, team.id);
    }

    const roundNumbers = [...new Set(input.matches.map((m) => m.round))];
    const roundIds = new Map<number, string>();
    if (roundNumbers.length > 0) {
      await tx
        .insert(rounds)
        .values(roundNumbers.map((number) => ({ seasonId, number })))
        .onConflictDoNothing({ target: [rounds.seasonId, rounds.number] });
      const saved = await tx
        .select({ id: rounds.id, number: rounds.number })
        .from(rounds)
        .where(and(eq(rounds.seasonId, seasonId), inArray(rounds.number, roundNumbers)));
      for (const round of saved) roundIds.set(round.number, round.id);
    }

    const before = await currentMatches(
      tx,
      input.matches.map((m) => m.externalId),
    );

    const changes: FixtureChange[] = [];
    let matchesAdded = 0;
    for (const provided of input.matches) {
      const old = before.get(provided.externalId);
      const match = old === undefined ? provided : keepProgress(old, provided);
      const values = {
        externalId: match.externalId,
        roundId: lookup(roundIds, match.round, 'round'),
        homeTeamId: lookup(teamIds, match.homeTeamExternalId, 'team'),
        awayTeamId: lookup(teamIds, match.awayTeamExternalId, 'team'),
        kickoffAt: match.kickoffAt,
        status: match.status,
      };
      const change = old === undefined ? null : compare(old, match, match.round);
      if (old === undefined) matchesAdded += 1;
      // Most of a season doesn't change between runs; skip those rows instead of rewriting them.
      else if (change === null) continue;
      else changes.push(change);

      const [saved] = await tx
        .insert(matches)
        .values(values)
        .onConflictDoUpdate({
          target: matches.externalId,
          set: {
            roundId: values.roundId,
            homeTeamId: values.homeTeamId,
            awayTeamId: values.awayTeamId,
            kickoffAt: values.kickoffAt,
            status: values.status,
            ...(values.status !== 'live' && { ended: false }),
          },
        })
        .returning({ id: matches.id });
      if (old === undefined || change?.score) await saveScore(tx, must(saved).id, match.score);
    }

    return { teams: teamIds.size, rounds: roundIds.size, matchesAdded, changes };
  });

export interface SaveMatchUpdatesResult {
  readonly changes: readonly FixtureChange[];
  /** Matches we don't have yet. The season sync adds them; nothing is saved for them here. */
  readonly unknown: readonly string[];
}

/**
 * Saves the latest kickoff time, status and score of matches we already have, in one
 * transaction. Only what changed is written, so polling it every few minutes is cheap and running
 * it twice is harmless.
 */
export const saveMatchUpdates = async (
  db: Database,
  updates: readonly MatchUpdate[],
): Promise<SaveMatchUpdatesResult> =>
  db.transaction(async (tx) => {
    const before = await currentMatches(
      tx,
      updates.map((u) => u.externalId),
    );
    const changes: FixtureChange[] = [];
    const unknown: string[] = [];
    for (const provided of updates) {
      const old = before.get(provided.externalId);
      if (old === undefined) {
        unknown.push(provided.externalId);
        continue;
      }
      const update = keepProgress(old, provided);
      const change = compare(old, update, old.round);
      // The clock moves every minute without being a change worth reporting, so it's saved apart.
      // Only a live match keeps one.
      const clock =
        update.clock === undefined
          ? null
          : update.status === 'live'
            ? (update.clock ?? NO_CLOCK)
            : NO_CLOCK;
      const reclocked = clock !== null && !sameClock(old.clock, clock);
      if (change === null && !reclocked) continue;
      if (change !== null) changes.push(change);
      if (change?.kickoffAt || change?.status || change?.ended !== undefined || reclocked) {
        await tx
          .update(matches)
          .set({
            kickoffAt: update.kickoffAt,
            status: update.status,
            ended: endedAfter(old, update),
            ...(clock !== null && {
              liveMinute: clock.minute,
              liveAddedMinutes: clock.addedMinutes,
              livePaused: clock.paused,
            }),
          })
          .where(eq(matches.id, old.id));
      }
      if (change?.score) await saveScore(tx, old.id, update.score);
    }
    return { changes, unknown };
  });

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

interface CurrentMatch {
  readonly id: string;
  readonly round: number;
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
  readonly score: MatchScore | null;
  /** When the score last changed. */
  readonly scoredAt: Date | null;
  readonly clock: MatchClock;
  readonly ended: boolean;
}

/** The matches we already have, with their score, by external id. */
async function currentMatches(
  tx: Transaction,
  externalIds: readonly string[],
): Promise<Map<string, CurrentMatch>> {
  if (externalIds.length === 0) return new Map();
  const rows = await tx
    .select({
      id: matches.id,
      externalId: matches.externalId,
      round: rounds.number,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
      homeScore: results.homeScore,
      awayScore: results.awayScore,
      scoredAt: results.updatedAt,
      ended: matches.ended,
      liveMinute: matches.liveMinute,
      liveAddedMinutes: matches.liveAddedMinutes,
      livePaused: matches.livePaused,
    })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .leftJoin(results, eq(results.matchId, matches.id))
    .where(inArray(matches.externalId, [...externalIds]));
  const current = new Map<string, CurrentMatch>();
  for (const {
    externalId,
    homeScore,
    awayScore,
    liveMinute,
    liveAddedMinutes,
    livePaused,
    ...row
  } of rows) {
    if (externalId === null) continue;
    const score =
      homeScore === null || awayScore === null ? null : { home: homeScore, away: awayScore };
    const clock = { minute: liveMinute, addedMinutes: liveAddedMinutes, paused: livePaused };
    current.set(externalId, { ...row, score, clock });
  }
  return current;
}

/** What changed between the saved match and the update, or null if nothing did. */
function compare(old: CurrentMatch, update: MatchUpdate, round: number): FixtureChange | null {
  const moved = old.kickoffAt.getTime() !== update.kickoffAt.getTime();
  const restatused = old.status !== update.status;
  const rescored = !sameScore(old.score, update.score);
  const ended = endedAfter(old, update);
  // The provider finishing the match is a change of status, not the source taking full time back.
  const reEnded = update.status === 'live' && old.ended !== ended;
  if (!moved && !restatused && !rescored && !reEnded) return null;
  return {
    externalId: update.externalId,
    round,
    kickoffAt: moved ? { from: old.kickoffAt, to: update.kickoffAt } : null,
    status: restatused ? { from: old.status, to: update.status } : null,
    score: rescored ? { from: old.score, to: update.score } : null,
    ...(reEnded && { ended }),
  };
}

/** Whether the match is over but not confirmed once the update is saved. Only a live one can be. */
const endedAfter = (old: CurrentMatch, update: MatchUpdate): boolean =>
  update.status === 'live' && (update.ended ?? old.ended);

/** How far a match has got. Postponed and cancelled matches are off this line. */
const PROGRESS: Partial<Record<MatchStatus, number>> = { scheduled: 0, live: 1, finished: 2 };

/**
 * The update with any step backwards undone. The provider sometimes sends old data for a match
 * that is being played: "not started" with no score, minutes after it sent a live score. Saving
 * that would hide the live score, so a match only goes back (finished to live, or to scheduled)
 * when its kickoff time moved too, which a real reschedule does. A postponement or cancellation
 * still goes through, and so does a score correction. A live or finished match also keeps its
 * score when the provider sends none.
 *
 * While the faster source gives no answer, a live match keeps the score that source gave at full
 * time, and for {@link BEHIND_MS} a score higher than the provider's, which may be behind (#743).
 */
function keepProgress<T extends MatchUpdate>(old: CurrentMatch, update: T): T {
  const moved = old.kickoffAt.getTime() !== update.kickoffAt.getTime();
  const was = PROGRESS[old.status];
  const now = PROGRESS[update.status];
  if (!moved && was !== undefined && now !== undefined && now < was) {
    // Leave the clock alone too: the old data says nothing about it.
    return { ...update, status: old.status, score: old.score, clock: undefined };
  }
  if (update.score === null && old.score !== null && now !== undefined && now > 0) {
    return { ...update, score: old.score };
  }
  if (old.status === 'live' && update.status === 'live' && old.score !== null) {
    const atFullTime = old.ended && update.ended === undefined;
    const recent = old.scoredAt !== null && Date.now() - old.scoredAt.getTime() < BEHIND_MS;
    if (atFullTime || (update.behind && recent && isLower(update.score, old.score))) {
      return { ...update, score: old.score, clock: undefined };
    }
  }
  return update;
}

const isLower = (a: MatchScore | null, b: MatchScore) =>
  a !== null && (a.home < b.home || a.away < b.away);

const sameClock = (a: MatchClock, b: MatchClock) =>
  a.minute === b.minute && a.addedMinutes === b.addedMinutes && a.paused === b.paused;

const sameScore = (a: MatchScore | null, b: MatchScore | null) =>
  a === null || b === null ? a === b : a.home === b.home && a.away === b.away;

/** Writes a match's score, or removes it when the provider has none (e.g. a voided restart). */
async function saveScore(tx: Transaction, matchId: string, score: MatchScore | null) {
  if (score === null) {
    await tx.delete(results).where(eq(results.matchId, matchId));
    return;
  }
  await tx
    .insert(results)
    .values({ matchId, homeScore: score.home, awayScore: score.away })
    .onConflictDoUpdate({
      target: results.matchId,
      // `$onUpdate` doesn't run for upserts, so set it here: the reveal job reads it.
      set: { homeScore: score.home, awayScore: score.away, updatedAt: new Date() },
    });
}

function lookup<K>(ids: ReadonlyMap<K, string>, key: K, what: string): string {
  const id = ids.get(key);
  if (id === undefined) throw new Error(`Fixtures refer to an unknown ${what}: ${String(key)}`);
  return id;
}

function must<T>(row: T | undefined): T {
  if (row === undefined) throw new Error('Upsert returned no row');
  return row;
}
