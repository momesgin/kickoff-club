import { count, eq, inArray, notInArray } from 'drizzle-orm';

import { pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

export interface ResetDataInput {
  /** Accounts to keep, by email. Each must exist, so a typo can't delete everyone. */
  readonly keepEmails: readonly string[];
  /** Only count what would go, and change nothing. */
  readonly dryRun: boolean;
}

export type ResetDataResult =
  | {
      readonly status: 'done' | 'dry-run';
      readonly usersDeleted: number;
      readonly leaguesDeleted: number;
    }
  /** These emails have no account, so nothing was deleted. */
  | { readonly status: 'missing-keep'; readonly emails: readonly string[] };

/**
 * Starts the data fresh (#505): deletes every account except the ones kept, and every private
 * league. Database cascades take what hangs off them: memberships, picks, sessions, standings,
 * invites, logos and import drafts. Kept: competition leagues like EPL (their rows of deleted
 * players go, and triggers mark them for scoring again), competitions, seasons, rounds, fixtures,
 * results, teams and the kept accounts with their own picks. One transaction.
 */
export const resetData = async (db: Database, input: ResetDataInput): Promise<ResetDataResult> => {
  const keep = [...new Set(input.keepEmails.map((email) => email.trim().toLowerCase()))];
  if (keep.length === 0) throw new Error('Give at least one account to keep.');

  return db.transaction(async (tx) => {
    const found = await tx
      .select({ email: users.email })
      .from(users)
      .where(inArray(users.email, keep));
    const known = new Set(found.map((row) => row.email));
    const missing = keep.filter((email) => !known.has(email));
    if (missing.length > 0) return { status: 'missing-keep', emails: missing } as const;

    const [userCount] = await tx
      .select({ n: count() })
      .from(users)
      .where(notInArray(users.email, keep));
    const [leagueCount] = await tx
      .select({ n: count() })
      .from(pools)
      .where(eq(pools.kind, 'private'));
    const counts = { usersDeleted: userCount?.n ?? 0, leaguesDeleted: leagueCount?.n ?? 0 };
    if (input.dryRun) return { status: 'dry-run', ...counts } as const;

    // Leagues first, so their memberships go with them rather than one player at a time.
    await tx.delete(pools).where(eq(pools.kind, 'private'));
    await tx.delete(users).where(notInArray(users.email, keep));
    return { status: 'done', ...counts } as const;
  });
};
