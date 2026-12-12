import { findCorrectableMatch, listPoolCorrections } from '@kickoff/db';
import { Notice } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../../lib/db.ts';
import { correctionNote, scoreLine } from '../../../../../../../lib/pools/corrections.ts';
import { loadPool } from '../../../../../../../lib/pools/server.ts';
import { ManageShell } from '../../../ManageShell.tsx';
import { CorrectForm } from './CorrectForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Correct result' };

/**
 * Manage › Matchweek › Correct result (#44): fix a wrong feed result for this pool only. Admins
 * and co-admins; only a match of a locked round that has kicked off.
 */
export default async function CorrectResultPage({
  params,
}: PageProps<'/pools/[poolId]/manage/matchweek/correct/[matchId]'>) {
  const [{ poolId, matchId }, user] = await Promise.all([params, requireUser()]);
  const loaded = await loadPool(user.id, poolId);
  const { pool } = loaded;
  if (pool.role === 'player') notFound();

  const { db } = database();
  const match = await findCorrectableMatch(db, pool.poolId, matchId, new Date());
  if (!match) notFound();
  const [correction] = await listPoolCorrections(db, pool.poolId, [match.id]);
  const feed =
    match.homeScore === null || match.awayScore === null
      ? null
      : { home: match.homeScore, away: match.awayScore };

  return (
    <ManageShell
      user={user}
      {...loaded}
      active="matchweek"
      back={{
        title: 'Correct result',
        href: `/pools/${pool.poolId}/manage/matchweek`,
        to: 'Matchweek',
      }}
    >
      <Notice icon="info">
        {`${match.home} v ${match.away} · `}
        {feed === null
          ? 'the feed has no score yet'
          : `feed says ${scoreLine(feed.home, feed.away)}`}
        {correction ? `. Corrected now: ${correctionNote(correction)}.` : '.'}
      </Notice>
      <CorrectForm
        poolId={pool.poolId}
        matchId={match.id}
        home={match.home}
        away={match.away}
        feed={feed}
        current={
          correction
            ? {
                kind: correction.kind,
                home: correction.homeScore,
                away: correction.awayScore,
                reason: correction.reason,
              }
            : null
        }
      />
    </ManageShell>
  );
}
