import { findInviteCode, listJoinRequests } from '@kickoff/db';
import { ActionRow, AppHeader, Button, buttonClassName } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { env } from '../../../../env.ts';
import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { AppLink } from '../../../../lib/nav.tsx';
import { poolHref } from '../../../../lib/pools/current.ts';
import { inviteUrl, maskEmail, whatsAppShareUrl } from '../../../../lib/pools/invite.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { answerRequestAction } from './actions.ts';
import { CopyLink } from './CopyLink.tsx';
import styles from './invite.module.css';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Invite players' };

/**
 * Invite players (the invite part of Penpot `phone / create-4` and the requests of
 * `phone / manage-members`): the pool's link to share, and the people waiting for approval.
 * Admins and co-admins only; to everyone else the page doesn't exist.
 */
export default async function InvitePage({ params }: PageProps<'/pools/[poolId]/invite'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  if (pool.role === 'player') notFound();

  const { db } = database();
  const [code, requests] = await Promise.all([
    findInviteCode(db, pool.poolId),
    listJoinRequests(db, pool.poolId),
  ]);
  if (code === undefined) notFound();
  const link = inviteUrl(env().appUrl, code);

  return (
    <div className={styles.screen}>
      <AppHeader
        variant="back"
        title="Invite players"
        backHref={poolHref(pool.poolId)}
        backLabel={`Back to ${pool.poolName}`}
        linkAs={AppLink}
      />
      <main className={styles.main}>
        <section className={styles.card} aria-labelledby="invite-link">
          <h2 id="invite-link" className={styles.label}>
            Invite link
          </h2>
          <p className={styles.link}>{link}</p>
          <div className={styles.buttons}>
            <CopyLink link={link} />
            <a
              href={whatsAppShareUrl(pool.poolName, link)}
              target="_blank"
              rel="noreferrer"
              className={buttonClassName({ kind: 'outline', fullWidth: true })}
            >
              WhatsApp
            </a>
          </div>
          <p className={styles.note}>
            Anyone with the link can ask to join. You approve each request, so a forwarded link
            can’t let strangers in.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="requests">
          <h2 id="requests" className={styles.overline}>
            {requests.length === 0
              ? 'Join requests'
              : `${String(requests.length)} ${requests.length === 1 ? 'person wants' : 'people want'} to join`}
          </h2>
          {requests.length === 0 ? (
            <p className={styles.note}>No one is waiting. New requests show up here.</p>
          ) : (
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
                            aria-label={`Decline ${request.name}`}
                          >
                            Decline
                          </Button>
                        </form>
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
                            aria-label={`Approve ${request.name}`}
                          >
                            Approve
                          </Button>
                        </form>
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
