import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { teams } from '../schema/teams.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { PickStyle } from '@kickoff/core';

type NewTeam = typeof teams.$inferInsert;
type NewMatch = typeof matches.$inferInsert;
type NewMembership = typeof memberships.$inferInsert;

let counter = 0;
const next = () => (counter += 1);

/**
 * Small builders for test data. Each fills in sensible defaults and returns the inserted row, so
 * a test only spells out what it is about.
 */
export const fixtures = (db: Database) => ({
  /** A round in a new competition and season. Give `externalId` to match a provider's code. */
  async round(number = 1, competition: { externalId?: string } = {}) {
    const [created] = await db
      .insert(competitions)
      .values({
        slug: `competition-${String(next())}`,
        name: 'Test League',
        roundLabel: 'Matchweek',
        ...competition,
      })
      .returning();
    const [season] = await db
      .insert(seasons)
      .values({
        competitionId: must(created).id,
        name: '2026/27',
        startsOn: '2026-08-15',
        endsOn: '2027-05-23',
      })
      .returning();
    const [round] = await db
      .insert(rounds)
      .values({ seasonId: must(season).id, number })
      .returning();
    return must(round);
  },

  /** Another round of the same season. */
  async nextRound(seasonId: string, number: number) {
    const [round] = await db.insert(rounds).values({ seasonId, number }).returning();
    return must(round);
  },

  async team(values: Partial<NewTeam> = {}) {
    const n = next();
    const [team] = await db
      .insert(teams)
      .values({
        name: `Team ${String(n)}`,
        shortName: `T${String(n)}`,
        code: 'TST',
        mainColour: '#C8102E',
        backupColour: '#FFFFFF',
        ...values,
      })
      .returning();
    return must(team);
  },

  async match(values: Pick<NewMatch, 'roundId' | 'kickoffAt'> & Partial<NewMatch>) {
    const homeTeamId = values.homeTeamId ?? (await this.team()).id;
    const awayTeamId = values.awayTeamId ?? (await this.team()).id;
    const [match] = await db
      .insert(matches)
      .values({ ...values, homeTeamId, awayTeamId })
      .returning();
    return must(match);
  },

  async user(name = `Player ${String(next())}`) {
    const [user] = await db
      .insert(users)
      .values({ name, email: `player${String(next())}@example.com` })
      .returning();
    return must(user);
  },

  /** A league. Home/away unless `pickStyle` says otherwise, so tap picks score in it. */
  async pool(seasonId: string, createdBy: string, pickStyle: PickStyle = 'home_away') {
    const [pool] = await db
      .insert(pools)
      .values({
        seasonId,
        name: 'Friday Five-a-side',
        inviteCode: `code-${String(next())}`,
        createdBy,
      })
      .returning();
    await db.insert(poolRules).values({ poolId: must(pool).id, pickStyle });
    return must(pool);
  },

  async membership(values: Pick<NewMembership, 'poolId'> & Partial<NewMembership>) {
    const [membership] = await db
      .insert(memberships)
      .values({ status: 'active', ...values })
      .returning();
    return must(membership);
  },
});

/** `.returning()` gives an array; an insert that succeeded always has exactly one row. */
function must<T>(row: T | undefined): T {
  if (row === undefined) throw new Error('Insert returned no row');
  return row;
}
