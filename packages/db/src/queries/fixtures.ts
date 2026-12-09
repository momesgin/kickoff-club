import { and, eq, inArray, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches, type matchStatus } from '../schema/matches.ts';
import { teams } from '../schema/teams.ts';

import type { Database } from '../database.ts';

type MatchStatus = (typeof matchStatus.enumValues)[number];

/** A competition's season as the fixtures provider describes it, already in our terms. */
export interface SeasonFixtures {
  readonly competition: {
    readonly externalId: string;
    readonly slug: string;
    readonly name: string;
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
  readonly matches: readonly {
    readonly externalId: string;
    readonly round: number;
    readonly kickoffAt: Date;
    readonly status: MatchStatus;
    readonly homeTeamExternalId: string;
    readonly awayTeamExternalId: string;
  }[];
}

/** A match whose kickoff time or status changed in this sync. */
export interface FixtureChange {
  readonly externalId: string;
  readonly round: number;
  readonly kickoffAt: { readonly from: Date; readonly to: Date } | null;
  readonly status: { readonly from: MatchStatus; readonly to: MatchStatus } | null;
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
 * Results are not touched; they have their own sync.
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
        set: { name: input.competition.name, roundLabel: input.competition.roundLabel },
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

    const externalIds = input.matches.map((m) => m.externalId);
    const before = new Map(
      externalIds.length === 0
        ? []
        : (
            await tx
              .select({
                externalId: matches.externalId,
                kickoffAt: matches.kickoffAt,
                status: matches.status,
              })
              .from(matches)
              .where(inArray(matches.externalId, externalIds))
          ).map((m) => [m.externalId, m]),
    );

    const changes: FixtureChange[] = [];
    let matchesAdded = 0;
    for (const match of input.matches) {
      const values = {
        externalId: match.externalId,
        roundId: lookup(roundIds, match.round, 'round'),
        homeTeamId: lookup(teamIds, match.homeTeamExternalId, 'team'),
        awayTeamId: lookup(teamIds, match.awayTeamExternalId, 'team'),
        kickoffAt: match.kickoffAt,
        status: match.status,
      };
      const old = before.get(match.externalId);
      if (old === undefined) {
        matchesAdded += 1;
      } else {
        const moved = old.kickoffAt.getTime() !== match.kickoffAt.getTime();
        const restatused = old.status !== match.status;
        // Most of a season doesn't change between runs; skip those rows instead of rewriting them.
        if (!moved && !restatused) continue;
        changes.push({
          externalId: match.externalId,
          round: match.round,
          kickoffAt: moved ? { from: old.kickoffAt, to: match.kickoffAt } : null,
          status: restatused ? { from: old.status, to: match.status } : null,
        });
      }
      await tx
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
          },
        });
    }

    return { teams: teamIds.size, rounds: roundIds.size, matchesAdded, changes };
  });

function lookup<K>(ids: ReadonlyMap<K, string>, key: K, what: string): string {
  const id = ids.get(key);
  if (id === undefined) throw new Error(`Fixtures refer to an unknown ${what}: ${String(key)}`);
  return id;
}

function must<T>(row: T | undefined): T {
  if (row === undefined) throw new Error('Upsert returned no row');
  return row;
}
