import { findPoolSettings, listJoinRequests, listPoolMembers } from '@kickoff/db';
import { ActionRow, Button } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { maskEmail } from '../../../../../../lib/pools/invite.ts';
import { membersView } from '../../../../../../lib/pools/members.ts';
import { loadPool } from '../../../../../../lib/pools/server.ts';
import { InviteContent } from '../../../invite/InviteContent.tsx';
import { InvitePopup } from '../../../invite/InvitePopup.tsx';
import styles from '../../manage.module.css';
import { answerRequestAction } from './actions.ts';
import { MembersList } from './MembersList.tsx';

import type { Metadata, Route } from 'next';

export const metadata: Metadata = { title: 'Members' };

/**
 * Manage › Members (Penpot `phone / manage-members`): join requests, then everyone in the pool,
 * with a button to add players. Until the first counted round locks, the admin can also add a
 * player who isn't on the app yet, and starting points can be set (#443). After that, a home/away
 * league can still change anyone's total (#666). Once the season is over
 * the pool is read-only: requests can only be declined, and nobody can be added or changed (#412).
 */
export default async function MembersPage({
  params,
  searchParams,
}: PageProps<'/leagues/[poolId]/manage/members'>) {
  const [{ poolId }, { invite }, user] = await Promise.all([params, searchParams, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  if (pool.role === 'player') notFound();

  const { db } = database();
  const [requests, members, finished, settings] = await Promise.all([
    listJoinRequests(db, pool.poolId),
    listPoolMembers(db, pool.poolId),
    isPoolFinished(pool.poolId),
    findPoolSettings(db, pool.poolId),
  ]);
  // Starting points (#443) can change until the first counted round locks, like the rules.
  const startingPointsOpen = settings !== null && !settings.rulesLocked && !finished;
  // A home/away league has players who still pick outside the app, so totals stay open (#666).
  const totalPointsOpen =
    settings !== null && settings.rulesLocked && settings.pickStyle === 'home_away' && !finished;
  const rows = membersView(
    members,
    { userId: user.id, role: pool.role },
    { readOnly: finished, startingPointsOpen, totalPointsOpen },
  );
  const firstNumber = settings?.firstRound ?? null;
  const firstRound = firstNumber === null ? null : `${pool.roundLabel} ${String(firstNumber)}`;
  const playing = members.filter((member) => member.status === 'active').length;

  return (
    <>
      {requests.length > 0 && (
        <section className={styles.section} aria-labelledby="requests">
          <h2 id="requests" className={styles.overline}>
            {`${String(requests.length)} ${requests.length === 1 ? 'person wants' : 'people want'} to join`}
          </h2>
          <ul className={styles.list}>
            {requests.map((request) => (
              <li key={request.membershipId}>
                <ActionRow
                  name={request.name}
                  detail={maskEmail(request.email)}
                  actions={
                    <>
                      <form
                        action={answerRequestAction.bind(
                          null,
                          pool.poolId,
                          request.membershipId,
                          false,
                        )}
                      >
                        <Button
                          type="submit"
                          kind="outline"
                          iconStart="close"
                          className={styles.roomyIcon}
                          aria-label={`Decline ${request.name}`}
                        >
                          Decline
                        </Button>
                      </form>
                      {!finished && (
                        <form
                          action={answerRequestAction.bind(
                            null,
                            pool.poolId,
                            request.membershipId,
                            true,
                          )}
                        >
                          <Button
                            type="submit"
                            kind="secondary"
                            iconStart="check"
                            className={styles.roomyIcon}
                            aria-label={`Approve ${request.name}`}
                          >
                            Approve
                          </Button>
                        </form>
                      )}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section} aria-labelledby="players">
        <h2 id="players" className={styles.overline}>
          {`${String(playing)} ${playing === 1 ? 'player' : 'players'}`}
        </h2>
        {/* The way to add people, easy to find: the link, the QR code and email. */}
        {!finished && (
          <InvitePopup
            href={`/leagues/${pool.poolId}/invite` as Route}
            startOpen={invite !== undefined}
            className={styles.addPlayers}
          >
            <InviteContent poolId={pool.poolId} poolName={pool.poolName} popup />
          </InvitePopup>
        )}
        <MembersList
          poolId={pool.poolId}
          members={rows}
          canAddPlaceholder={startingPointsOpen && pool.role === 'admin'}
          pointsNote={
            startingPointsOpen
              ? `If your league started before the app, give each player their points so far with Set starting points. You can change them until ${firstRound ?? 'the first round'} kicks off.`
              : totalPointsOpen
                ? 'Change points sets a player’s total at any time, for example for someone who still picks outside the app. Everyone sees each change on the Table.'
                : null
          }
        />
      </section>
    </>
  );
}
