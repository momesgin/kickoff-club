import { and, eq, gte, inArray } from 'drizzle-orm';

import { seasons } from '../schema/competitions.ts';
import { memberships, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

export type MakeCompetitionAdminResult =
  | { readonly status: 'done'; readonly leagues: number; readonly joined: number }
  | { readonly status: 'no-user' };

/**
 * Makes the app's owner the admin of every competition league whose season is still open, like
 * EPL (#507), so they have the same admin screens as in a private league. Joins them first if they
 * aren't in it. Safe to run again. Competition leagues still have no creator: the role is on the
 * membership only.
 */
export const makeCompetitionAdmin = async (
  db: Database,
  { email, now }: { readonly email: string; readonly now: Date },
): Promise<MakeCompetitionAdminResult> =>
  db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.trim().toLowerCase()));
    if (!user) return { status: 'no-user' } as const;

    const today = now.toISOString().slice(0, 10);
    const leagues = await tx
      .select({ id: pools.id })
      .from(pools)
      .innerJoin(seasons, eq(seasons.id, pools.seasonId))
      .where(and(eq(pools.kind, 'competition'), gte(seasons.endsOn, today)));
    if (leagues.length === 0) return { status: 'done', leagues: 0, joined: 0 } as const;
    const leagueIds = leagues.map((league) => league.id);

    const existing = await tx
      .select({ id: memberships.id, poolId: memberships.poolId })
      .from(memberships)
      .where(and(eq(memberships.userId, user.id), inArray(memberships.poolId, leagueIds)));
    if (existing.length > 0) {
      await tx
        .update(memberships)
        .set({ role: 'admin', status: 'active', updatedAt: now })
        .where(
          inArray(
            memberships.id,
            existing.map((row) => row.id),
          ),
        );
    }
    const inLeague = new Set(existing.map((row) => row.poolId));
    const joining = leagueIds.filter((id) => !inLeague.has(id));
    if (joining.length > 0) {
      await tx.insert(memberships).values(
        joining.map((poolId) => ({
          poolId,
          userId: user.id,
          role: 'admin' as const,
          status: 'active' as const,
          joinedAt: now,
        })),
      );
    }
    return { status: 'done', leagues: leagueIds.length, joined: joining.length } as const;
  });
