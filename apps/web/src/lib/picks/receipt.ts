import { formatKickoff, roundTitle, roundWindow } from '@kickoff/core';
import { findReceiptContext, listMyRoundPicks, listRoundMatches, type Database } from '@kickoff/db';

import { poolHref } from '../pools/current.ts';
import { groupByKickoff } from './view.ts';

import type { PickReceiptInput, ReceiptGroup } from '@kickoff/email';

const NOTES = { postponed: 'Postponed', cancelled: 'Cancelled' } as const;

/**
 * The receipt sent after a submit, built from what the database holds: which matches have a
 * sealed pick, never which side. Nobody can read the picks until the deadline, including us and
 * the email provider, which keeps a copy of every email. The full receipt with the picks goes
 * out when the picks open (#35).
 *
 * Null when there is nothing to send: receipts turned off, or not the person's own membership.
 */
export const sealedReceipt = async (
  db: Database,
  input: {
    readonly userId: string;
    readonly membershipId: string;
    readonly roundId: string;
    readonly appUrl: string;
    readonly now: Date;
  },
): Promise<PickReceiptInput | null> => {
  const context = await findReceiptContext(db, input);
  if (!context?.receiptEmails) return null;

  const [matches, mine] = await Promise.all([
    listRoundMatches(db, input.roundId),
    listMyRoundPicks(db, input.membershipId, input.roundId),
  ]);
  const window = roundWindow(matches, input.now);
  if (window.state === 'empty') return null;

  const picked = new Set(mine.map((pick) => pick.matchId));
  const groups: ReceiptGroup[] = groupByKickoff(matches, context.timeZone).map((group) => ({
    label: group.label,
    matches: group.matches.map((match) => {
      const note =
        match.status === 'postponed' || match.status === 'cancelled'
          ? NOTES[match.status]
          : undefined;
      return {
        home: match.home.name,
        away: match.away.name,
        pick: picked.has(match.id) ? 'sealed' : null,
        ...(note && { note }),
      };
    }),
  }));

  return {
    to: context.email,
    poolName: context.poolName,
    roundTitle: roundTitle(context.roundLabel, {
      number: context.roundNumber,
      name: context.roundName,
    }),
    deadline: formatKickoff(window.deadline, context.timeZone).replace(', ', ' · '),
    groups,
    picksUrl: new URL(poolHref(context.poolId), input.appUrl).toString(),
    settingsUrl: new URL('/profile', input.appUrl).toString(),
  };
};
