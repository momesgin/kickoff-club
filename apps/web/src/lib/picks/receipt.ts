import { formatKickoff, roundWindow } from '@kickoff/core';
import {
  claimPickReceipt,
  findReceiptContext,
  listMyRoundPicks,
  listRoundMatches,
  releasePickReceipt,
  type Database,
} from '@kickoff/db';
import { pickReceiptEmail } from '@kickoff/email';

import { poolHref } from '../pools/current.ts';
import { groupByKickoff } from './view.ts';

import type { EmailSender, PickReceiptInput, ReceiptGroup } from '@kickoff/email';

const NOTES = { postponed: 'Postponed', cancelled: 'Cancelled' } as const;

/**
 * The receipt sent once every match has a pick, built from what the database holds: which matches
 * have a sealed pick, never which side. Nobody can read the picks until the deadline, including us
 * and the email provider, which keeps a copy of every email. The full receipt with the picks goes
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
    roundTitle: `${context.roundLabel} ${String(context.roundNumber)}`,
    deadline: formatKickoff(window.deadline, context.timeZone).replace(', ', ' · '),
    groups,
    picksUrl: new URL(poolHref(context.poolId), input.appUrl).toString(),
    settingsUrl: new URL('/profile', input.appUrl).toString(),
  };
};

/**
 * Sends the sealed receipt for a round once (#419). Picks save one tap at a time, so this runs when
 * a save leaves every match with a pick; a later change, or a second save that finishes at the
 * same time, sends nothing. A failed send gives the claim back, so the next complete save tries
 * again.
 */
export const sendSealedReceiptOnce = async (
  db: Database,
  sender: EmailSender,
  input: Parameters<typeof sealedReceipt>[1],
): Promise<'sent' | 'already-sent' | 'nothing-to-send'> => {
  const ids = { membershipId: input.membershipId, roundId: input.roundId };
  if (!(await claimPickReceipt(db, { ...ids, now: input.now }))) return 'already-sent';
  try {
    const receipt = await sealedReceipt(db, input);
    if (!receipt) return 'nothing-to-send';
    await sender.send(await pickReceiptEmail(receipt));
    return 'sent';
  } catch (error) {
    await releasePickReceipt(db, ids);
    throw error;
  }
};
