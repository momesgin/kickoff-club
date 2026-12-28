import 'server-only';

import { formatKickoff, reminderTimeLeft } from '@kickoff/core';
import {
  claimManualReminder,
  findCurrentRound,
  listRoundProgress,
  releaseManualReminder,
} from '@kickoff/db';
import { deadlineReminderEmail, describeEmailError } from '@kickoff/email';

import { env } from '../../env.ts';
import { database } from '../db.ts';
import { emailSender } from '../email.ts';
import { picksHref } from './current.ts';
import { matchweekView } from './matchweek.ts';
import { countsRound } from './start.ts';

import type { PlayerPool } from '@kickoff/db';

export interface RemindResult {
  readonly sent: number;
  readonly failed: number;
}

/**
 * Emails a reminder to each chosen player who still has picks to make in the open round (#43).
 * Each player gets at most one such email a round, whoever presses Remind, because the send is
 * recorded first; a failed email gives the claim back. Players with reminders off are skipped.
 * Callers check the sender runs the pool.
 */
export const remindPlayers = async (
  sender: { readonly id: string; readonly name: string },
  pool: Pick<PlayerPool, 'poolId' | 'poolName' | 'seasonId' | 'roundLabel' | 'startsFromRound'>,
  membershipIds: readonly string[],
  now: Date,
): Promise<RemindResult> => {
  const { db } = database();
  const round = await findCurrentRound(db, pool.seasonId, now);
  if (round?.window.state !== 'open' || !countsRound(pool, round.number)) {
    return { sent: 0, failed: 0 };
  }

  const { total, players } = await listRoundProgress(db, {
    poolId: pool.poolId,
    roundId: round.id,
  });
  const remindable = new Set(matchweekView(players, total, sender.id).remindable);
  const chosen = players.filter(
    (player) => membershipIds.includes(player.membershipId) && remindable.has(player.membershipId),
  );

  const email = emailSender();
  const { appUrl } = env();
  let sent = 0;
  let failed = 0;
  for (const player of chosen) {
    if (player.email === null || player.timeZone === null) continue;
    const claim = { membershipId: player.membershipId, roundId: round.id, now };
    if (!(await claimManualReminder(db, claim))) continue;
    try {
      await email.send(
        await deadlineReminderEmail({
          to: player.email,
          leagueNames: [pool.poolName],
          roundTitle: `${pool.roundLabel} ${String(round.number)}`,
          deadline: formatKickoff(round.window.deadline, player.timeZone).replace(', ', ' · '),
          timeLeft: reminderTimeLeft(round.window.deadline, now),
          missing: total - player.picked,
          total,
          picksUrl: new URL(picksHref, appUrl).toString(),
          settingsUrl: new URL('/profile', appUrl).toString(),
          remindedBy: sender.name,
        }),
      );
      sent += 1;
    } catch (error) {
      await releaseManualReminder(db, claim);
      failed += 1;
      // The error's name only: messages from email providers can echo the address.
      console.error('Manual reminder failed to send', describeEmailError(error));
    }
  }
  return { sent, failed };
};
