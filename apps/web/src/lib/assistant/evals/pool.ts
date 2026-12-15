import { schema } from '@kickoff/db';
import { fixtures } from '@kickoff/db/testing';

import type { Database } from '@kickoff/db';

/** The evals' "today": matchweek 1 is played and revealed, matchweek 2 is next. */
export const EVAL_NOW = new Date('2026-08-27T12:00:00Z');

export interface EvalPool {
  readonly poolId: string;
  /** Ana, the pool's admin, who asks. */
  readonly adminId: string;
}

const at = (iso: string) => new Date(iso);

/**
 * The pool every eval asks about. Ana is the admin, Cleo a co-admin and Ben a player. Dev and Eve
 * are imported players from the pool's history, so they can be renamed, and Eve missed matchweek
 * 1. The table after matchweek 1: Ana 3, Cleo 2, Dev 2, Ben 1, Eve 0.
 */
export const seedEvalPool = async (db: Database): Promise<EvalPool> => {
  const make = fixtures(db);
  const first = await make.round(1);
  const [second] = await db
    .insert(schema.rounds)
    .values({ seasonId: first.seasonId, number: 2 })
    .returning();
  if (!second) throw new Error('Matchweek 2 was not added.');

  const team = async (name: string) => (await make.team({ name, shortName: name })).id;
  const [arsenal, chelsea, liverpool, everton, spurs, fulham] = await Promise.all(
    ['Arsenal', 'Chelsea', 'Liverpool', 'Everton', 'Spurs', 'Fulham'].map(team),
  );
  const played = async (home: string, away: string, score: [number, number], hour: string) => {
    const match = await make.match({
      roundId: first.id,
      kickoffAt: at(`2026-08-22T${hour}:00:00Z`),
      status: 'finished',
      homeTeamId: home,
      awayTeamId: away,
    });
    await db
      .insert(schema.results)
      .values({ matchId: match.id, homeScore: score[0], awayScore: score[1] });
    return match.id;
  };
  // Home win, home win, away win.
  const week1 = [
    await played(must(arsenal), must(chelsea), [2, 1], '12'),
    await played(must(liverpool), must(everton), [3, 0], '14'),
    await played(must(spurs), must(fulham), [1, 2], '16'),
  ];
  await make.match({
    roundId: second.id,
    kickoffAt: at('2026-08-29T14:00:00Z'),
    homeTeamId: must(chelsea),
    awayTeamId: must(liverpool),
  });
  await make.match({
    roundId: second.id,
    kickoffAt: at('2026-08-29T16:30:00Z'),
    homeTeamId: must(fulham),
    awayTeamId: must(arsenal),
  });

  const ana = await make.user('Ana');
  const ben = await make.user('Ben');
  const cleo = await make.user('Cleo');
  const pool = await make.pool(first.seasonId, ana.id);
  const anaIn = await make.membership({ poolId: pool.id, userId: ana.id, role: 'admin' });
  const benIn = await make.membership({ poolId: pool.id, userId: ben.id });
  const cleoIn = await make.membership({ poolId: pool.id, userId: cleo.id, role: 'co_admin' });
  const devIn = await make.membership({ poolId: pool.id, placeholderName: 'Dev' });
  const eveIn = await make.membership({ poolId: pool.id, placeholderName: 'Eve' });

  const revealedAt = at('2026-08-22T12:01:00Z');
  const picks = (
    membershipId: string,
    sides: readonly ('home' | 'away')[],
    source: 'app' | 'import' = 'app',
  ) =>
    sides.map((side, index) => ({
      membershipId,
      matchId: must(week1[index]),
      side,
      revealedAt,
      source,
    }));
  await db
    .insert(schema.picks)
    .values([
      ...picks(anaIn.id, ['home', 'home', 'away']),
      ...picks(benIn.id, ['away', 'home', 'home']),
      ...picks(cleoIn.id, ['home', 'away', 'away']),
      ...picks(devIn.id, ['home', 'home', 'home'], 'import'),
    ]);
  const standing = (membershipId: string, correct: number, missed: number, rank: number) => ({
    poolId: pool.id,
    roundId: first.id,
    membershipId,
    roundPoints: correct,
    correct,
    wrong: 3 - correct - missed,
    missed,
    totalPoints: correct,
    rank,
  });
  await db
    .insert(schema.roundStandings)
    .values([
      standing(anaIn.id, 3, 0, 1),
      standing(cleoIn.id, 2, 0, 2),
      standing(devIn.id, 2, 0, 2),
      standing(benIn.id, 1, 0, 4),
      standing(eveIn.id, 0, 3, 5),
    ]);

  return { poolId: pool.id, adminId: ana.id };
};

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Missing seed row');
  return value;
}
