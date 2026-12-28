import {
  findComparison,
  listPoolLogoVersions,
  listRoundMatches,
  listRoundPicks,
  listSeasonRounds,
  listTeamLogoVersions,
} from '@kickoff/db';
import { EmptyState, HeadToHead, PickDuel } from '@kickoff/ui';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { requireUser } from '../../../../../lib/auth/server.ts';
import { finishedRounds, headToHead, pickDuels } from '../../../../../lib/compare/view.ts';
import { database } from '../../../../../lib/db.ts';
import { poolHref } from '../../../../../lib/pools/current.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';
import { withTeamLogos } from '../../../../../lib/pools/team-logos.ts';
import { summariseRounds } from '../../../../../lib/results/view.ts';
import { SubPageHeader } from '../../../../_pool/SubPageHeader.tsx';
import styles from './compare.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'You and another player' };

/**
 * You against another player of the league (#597), from their name in the table: matchweeks won
 * by each of you, your numbers side by side, and the latest matchweek's matches where you picked
 * differently. Only matchweeks past their deadline that count for both of you are in it.
 */
export default async function ComparePage({
  params,
}: PageProps<'/leagues/[poolId]/compare/[membershipId]'>) {
  const [{ poolId, membershipId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  const you = pool.membershipId;
  if (membershipId === you || !z.uuid().safeParse(membershipId).success) notFound();
  const { db } = database();
  const comparison = await findComparison(db, { poolId: pool.poolId, you, them: membershipId });
  if (!comparison) notFound();

  const theirName = comparison.name ?? comparison.placeholderName ?? 'A player';
  const rounds = summariseRounds(await listSeasonRounds(db, pool.seasonId), new Date());
  const latestId = comparison.rounds.at(-1)?.roundId;
  const latest = rounds.find((round) => round.id === latestId && round.state !== 'sealed');
  const finished = finishedRounds(comparison.rounds, rounds);

  let content;
  if (latest === undefined) {
    content = (
      <EmptyState
        icon="clock"
        heading="Nothing to compare yet"
        body={`This fills in after the first ${pool.roundLabel.toLowerCase()} that counts for both you and ${theirName}.`}
      />
    );
  } else {
    const [matches, logos, ownLogos, picks] = await Promise.all([
      listRoundMatches(db, latest.id),
      listPoolLogoVersions(db, pool.poolId),
      listTeamLogoVersions(db),
      listRoundPicks(db, pool.poolId, latest.id, [you, membershipId]),
    ]);
    const duels = pickDuels({
      round: latest,
      matches: withTeamLogos(matches, pool.poolId, logos, ownLogos),
      picks,
      pickStyle: pool.pickStyle,
      pointsPerCorrectPick: comparison.pointsPerCorrectPick,
      you,
      them: membershipId,
      timeZone: user.timeZone,
    });
    const roundName = pool.roundLabel.toLowerCase();
    content = (
      <>
        <div className={styles.section}>
          <HeadToHead
            yourName={user.name}
            theirName={theirName}
            wonLabel={`${roundName}s won`}
            {...headToHead(finished, pool.pickStyle)}
          />
          <p className={styles.note}>
            {finished.length === 0
              ? `Counts once the first ${roundName} you both played is finished.`
              : `From the ${finished.length === 1 ? roundName : `${String(finished.length)} ${roundName}s`} that ${finished.length === 1 ? 'counts' : 'count'} for both of you.`}
          </p>
        </div>
        <section className={styles.section} aria-labelledby="differed">
          <h2 id="differed" className={styles.overline}>
            {`${pool.roundLabel} ${String(latest.number)} · where you differed`}
          </h2>
          {duels.length === 0 ? (
            <p className={styles.note}>You both picked the same in every match.</p>
          ) : (
            <ul className={styles.duels}>
              {duels.map(({ id, ...duel }) => (
                <li key={id}>
                  <PickDuel {...duel} theirName={theirName} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    );
  }

  return (
    <div className={styles.screen}>
      <SubPageHeader
        user={{ name: user.name }}
        title={`You and ${theirName}`}
        backHref={poolHref(pool.poolId, 'table')}
        backLabel={`Back to ${pool.poolName}`}
        active="leagues"
      />
      <main className={styles.main}>{content}</main>
    </div>
  );
}
