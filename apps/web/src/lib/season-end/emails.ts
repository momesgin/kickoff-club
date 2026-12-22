import { claimSeasonEndEmail, listSeasonEndPools, releaseSeasonEndEmail } from '@kickoff/db';
import { describeEmailError, seasonOverEmail } from '@kickoff/email';

import { poolHref } from '../pools/current.ts';
import { emailRecap } from '../pools/recap.ts';

import type { Database } from '@kickoff/db';
import type { EmailSender } from '@kickoff/email';

export interface SeasonEndEmailRun {
  readonly sent: number;
  readonly failed: number;
}

/**
 * Sends the season-over recap (#411) once to each player with Matchweek recap on, after the last
 * round of their pool's season is revealed. Safe to run as often as wanted: each send is claimed
 * first, and given back if it fails.
 */
export const sendSeasonEndEmails = async ({
  db,
  email,
  appUrl,
  now,
}: {
  readonly db: Database;
  readonly email: EmailSender;
  readonly appUrl: string;
  readonly now: Date;
}): Promise<SeasonEndEmailRun> => {
  let sent = 0;
  let failed = 0;
  for (const pool of await listSeasonEndPools(db, now)) {
    const tableUrl = new URL(poolHref(pool.poolId, 'table'), appUrl).toString();
    for (const player of pool.players) {
      const claim = { membershipId: player.membershipId, now };
      if (!(await claimSeasonEndEmail(db, claim))) continue;
      try {
        await email.send(
          await seasonOverEmail({
            to: player.email,
            poolName: pool.poolName,
            seasonName: pool.seasonName,
            roundWord: pool.roundLabel.toLocaleLowerCase('en-GB'),
            ...emailRecap(pool.recap.standings.get(player.membershipId) ?? null, pool.recap),
            tableUrl,
            settingsUrl: new URL('/profile', appUrl).toString(),
          }),
        );
        sent += 1;
      } catch (error) {
        await releaseSeasonEndEmail(db, { membershipId: player.membershipId });
        failed += 1;
        // The error's name only: messages from email providers can echo the address.
        console.error('Season over email failed to send', describeEmailError(error));
      }
    }
  }
  return { sent, failed };
};
