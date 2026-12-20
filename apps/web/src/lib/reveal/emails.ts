import {
  claimRevealEmail,
  listMyRoundPicks,
  listRevealEmailCandidates,
  listRoundMatches,
  releaseRevealEmail,
} from '@kickoff/db';
import { describeEmailError, picksOpenEmail } from '@kickoff/email';

import { groupByKickoff } from '../picks/view.ts';
import { poolHref } from '../pools/current.ts';
import { readMyPick } from '../results/view.ts';

import type { PickStyle } from '@kickoff/core';
import type { Database } from '@kickoff/db';
import type { EmailSender, ReceiptGroup } from '@kickoff/email';

const NOTES = { postponed: 'Postponed', cancelled: 'Cancelled' } as const;

export interface RevealEmailRun {
  readonly sent: number;
  readonly failed: number;
}

/**
 * The player's own picks for the email, one row per match like My picks. A pick counts in all the
 * player's pools (#445), and this pool reads it by its own pick style.
 */
const ownPicks = async (
  db: Database,
  {
    userId,
    roundId,
    timeZone,
    pickStyle,
  }: { userId: string; roundId: string; timeZone: string; pickStyle: PickStyle },
): Promise<ReceiptGroup[]> => {
  const [matches, mine] = await Promise.all([
    listRoundMatches(db, roundId),
    listMyRoundPicks(db, userId, roundId),
  ]);
  const byMatch = new Map(mine.map((pick) => [pick.matchId, pick]));
  return groupByKickoff(matches, timeZone).map((group) => ({
    label: group.label,
    matches: group.matches.map((match) => {
      const note =
        match.status === 'postponed' || match.status === 'cancelled'
          ? NOTES[match.status]
          : undefined;
      const pick = byMatch.get(match.id);
      const score = pickStyle === 'score' ? pick?.score : undefined;
      return {
        home: match.home.name,
        away: match.away.name,
        pick: pick ? readMyPick(pickStyle, pick) : null,
        ...(score && { score }),
        ...(note && { note }),
      };
    }),
  }));
};

/**
 * Sends the "picks are open" email (#39) to every player owed one: their own picks if receipts
 * are on, and a pointer to everyone's if reveal alerts are on, in one email per round. Safe to
 * run as often as wanted: each send is claimed first, and given back if it fails.
 */
export const sendRevealEmails = async ({
  db,
  email,
  appUrl,
  now,
}: {
  readonly db: Database;
  readonly email: EmailSender;
  readonly appUrl: string;
  readonly now: Date;
}): Promise<RevealEmailRun> => {
  let sent = 0;
  let failed = 0;
  for (const candidate of await listRevealEmailCandidates(db, now)) {
    const claim = { membershipId: candidate.membershipId, roundId: candidate.roundId, now };
    if (!(await claimRevealEmail(db, claim))) continue;
    try {
      await email.send(
        await picksOpenEmail({
          to: candidate.email,
          poolName: candidate.poolName,
          roundTitle: candidate.roundTitle,
          revealAlert: candidate.revealAlerts,
          ...(candidate.receiptEmails && { groups: await ownPicks(db, candidate) }),
          resultsUrl: new URL(
            poolHref(candidate.poolId, 'everyone', `/${String(candidate.roundNumber)}`),
            appUrl,
          ).toString(),
          settingsUrl: new URL('/profile', appUrl).toString(),
        }),
      );
      sent += 1;
    } catch (error) {
      await releaseRevealEmail(db, claim);
      failed += 1;
      // The error's name only: messages from email providers can echo the address.
      console.error('Picks open email failed to send', describeEmailError(error));
    }
  }
  return { sent, failed };
};
