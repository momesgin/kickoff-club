import { and, eq, gt, isNull } from 'drizzle-orm';

import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';

import type { Database } from '../database.ts';

export interface SealedPickInput {
  readonly userId: string;
  readonly matchId: string;
  /** Which part of the pick this is: the Home or Away tap, or the score. */
  readonly part: 'tap' | 'score';
  /** Timelock ciphertext produced in the browser. The plain pick never reaches the server. */
  readonly ciphertext: string;
  readonly drandRound: number;
  /** Server time of the request. Passed in so tests are deterministic. */
  readonly now: Date;
}

export type SavePickResult = 'saved' | 'locked';

/**
 * Stores or replaces one sealed part of a pick, leaving the other part as it is. Refuses once the match has kicked off or is no longer
 * scheduled, and never overwrites a pick that has been revealed.
 *
 * The match row is read with a share lock inside the transaction, so a status change (say, to
 * postponed) can't land between the check and the write.
 */
export const saveSealedPick = async (
  db: Database,
  { userId, matchId, part, ciphertext, drandRound, now }: SealedPickInput,
): Promise<SavePickResult> =>
  db.transaction(async (tx) => {
    const [open] = await tx
      .select({ id: matches.id })
      .from(matches)
      .where(
        and(eq(matches.id, matchId), gt(matches.kickoffAt, now), eq(matches.status, 'scheduled')),
      )
      .for('share');
    if (!open) return 'locked';

    const sealed =
      part === 'tap'
        ? { sideCiphertext: ciphertext, sideDrandRound: drandRound }
        : { scoreCiphertext: ciphertext, scoreDrandRound: drandRound };
    const saved = await tx
      .insert(picks)
      .values({ userId, matchId, ...sealed, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: [picks.userId, picks.matchId],
        set: { ...sealed, updatedAt: now },
        setWhere: isNull(part === 'tap' ? picks.sideRevealedAt : picks.scoreRevealedAt),
      })
      .returning({ id: picks.id });

    return saved.length > 0 ? 'saved' : 'locked';
  });
