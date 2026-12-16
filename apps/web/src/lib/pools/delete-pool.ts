import 'server-only';

import { deletePool } from '@kickoff/db';
import { describeEmailError, poolDeletedEmail } from '@kickoff/email';

import { env } from '../../env.ts';
import { database } from '../db.ts';
import { emailSender } from '../email.ts';
import { poolDeletedEmails } from './delete.ts';

/**
 * Deletes the pool if `admin` runs it, then emails each player their recap. The delete has
 * committed by then, so an email that fails is logged and the pool stays deleted.
 */
export const deletePoolAndTellPlayers = async (
  admin: { readonly id: string; readonly name: string },
  poolId: string,
): Promise<boolean> => {
  const result = await deletePool(database().db, { poolId, userId: admin.id });
  if (!result.deleted) return false;

  const sender = emailSender();
  const emails = poolDeletedEmails(result, admin, new URL('/leagues', env().appUrl).toString());
  const results = await Promise.allSettled(
    emails.map(async (input) => {
      await sender.send(await poolDeletedEmail(input));
    }),
  );
  const reasons = results.flatMap((sent) =>
    sent.status === 'rejected' ? [describeEmailError(sent.reason)] : [],
  );
  if (reasons.length > 0) {
    // describeEmailError never quotes an address: other errors give their name only.
    console.error(
      `Pool-deleted emails not sent (${String(reasons.length)} of ${String(emails.length)}):`,
      [...new Set(reasons)].join('; '),
    );
  }
  return true;
};
