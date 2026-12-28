import { aliasedTable, and, asc, eq, isNotNull, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { memberships, poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

const yours = aliasedTable(roundStandings, 'yours');
const theirs = aliasedTable(roundStandings, 'theirs');
const yourPlace = aliasedTable(memberships, 'your_place');
const theirPlace = aliasedTable(memberships, 'their_place');

/**
 * Whether a round counts for a player: they made a pick in it, or were in the league by its
 * deadline and missed it. So nobody loses the matchweeks from before they joined, and a player an
 * import brought in, who has starting points and no picks, has none.
 */
const countsFor = (row: typeof yours, player: typeof yourPlace) =>
  sql`(${row.correct} + ${row.wrong} > 0 or (
    ${player.userId} is not null
    and coalesce(${player.joinedAt}, ${player.createdAt}) <= ${rounds.lockedAt}
  ))`;

/**
 * Two players of a league, for the page that compares them (#597): the other player's name, and
 * both players' points and right picks in every round that counts for both, in order. Undefined
 * unless both are active in the league. Rounds before their deadline are left out here, whatever
 * the table holds, so nothing of them can reach the page.
 */
export const findComparison = async (
  db: Database,
  { poolId, you, them }: { poolId: string; you: string; them: string },
) => {
  const isActive = (player: typeof yourPlace, membershipId: string) =>
    and(eq(player.id, membershipId), eq(player.poolId, poolId), eq(player.status, 'active'));
  const [players] = await db
    .select({
      name: users.name,
      placeholderName: theirPlace.placeholderName,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
    })
    .from(theirPlace)
    .innerJoin(yourPlace, isActive(yourPlace, you))
    .innerJoin(poolRules, eq(poolRules.poolId, theirPlace.poolId))
    .leftJoin(users, eq(users.id, theirPlace.userId))
    .where(isActive(theirPlace, them));
  if (!players) return undefined;

  const shared = await db
    .select({
      roundId: rounds.id,
      roundNumber: rounds.number,
      you: { points: yours.roundPoints, correct: yours.correct, exact: yours.exact },
      them: { points: theirs.roundPoints, correct: theirs.correct, exact: theirs.exact },
    })
    .from(yours)
    .innerJoin(theirs, and(eq(theirs.roundId, yours.roundId), eq(theirs.poolId, yours.poolId)))
    .innerJoin(rounds, eq(rounds.id, yours.roundId))
    .innerJoin(yourPlace, eq(yourPlace.id, yours.membershipId))
    .innerJoin(theirPlace, eq(theirPlace.id, theirs.membershipId))
    .where(
      and(
        eq(yours.poolId, poolId),
        eq(yours.membershipId, you),
        eq(theirs.membershipId, them),
        isNotNull(rounds.lockedAt),
        countsFor(yours, yourPlace),
        countsFor(theirs, theirPlace),
      ),
    )
    .orderBy(asc(rounds.number));
  return { ...players, rounds: shared };
};

export type Comparison = NonNullable<Awaited<ReturnType<typeof findComparison>>>;
