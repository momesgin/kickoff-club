import { findInviteCode, listEmailInvites, listJoinRequests } from '@kickoff/db';
import { ActionRow, AppHeader, Button, buttonClassName } from '@kickoff/ui';
import Image from 'next/image';
import { notFound } from 'next/navigation';

import { env } from '../../../../env.ts';
import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { AppLink } from '../../../../lib/nav.tsx';
import { poolHref } from '../../../../lib/pools/current.ts';
import { inviteUrl, maskEmail, whatsAppShareUrl } from '../../../../lib/pools/invite.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { answerRequestAction, cancelInviteAction } from './actions.ts';
import { CopyLink } from './CopyLink.tsx';
import { EmailInviteForm } from './EmailInviteForm.tsx';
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
  const [code, requests, emailInvites] = await Promise.all([
    findInviteCode(db, pool.poolId),
    listJoinRequests(db, pool.poolId),
    listEmailInvites(db, pool.poolId),
  ]);
  const qrHref = `/pools/${pool.poolId}/invite/qr.svg`;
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
          <div className={styles.qr}>
            {/* Decorative here: the link above says the same, and screen readers can copy it. */}
            {/* Unoptimized: a small SVG from our own route, private to admins, never cached. */}
            <Image
              src={qrHref}
              alt=""
              className={styles.qrImage}
              width={96}
              height={96}
              unoptimized
            />
            <div className={styles.qrText}>
              <p className={styles.qrTitle}>Scan to join</p>
              <p className={styles.note}>Show it on your screen at the pub, or save it to print.</p>
              <a href={`${qrHref}?download`} download className={styles.textLink}>
                Save QR code
              </a>
            </div>
          </div>
          <p className={styles.note}>
            Anyone with the link can ask to join. You approve each request, so a forwarded link
            can’t let strangers in.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="by-email">
          <h2 id="by-email" className={styles.overline}>
            Invite by email
          </h2>
          <div className={styles.card}>
            <EmailInviteForm poolId={pool.poolId} />
          </div>
          {emailInvites.length > 0 && (
            <ul className={styles.list} aria-label="Invited by email">
              {emailInvites.map((invite) => (
                <li key={invite.id} className={styles.invited}>
                  <div className={styles.invitedText}>
                    <span className={styles.invitedEmail}>{invite.email}</span>
                    <span className={styles.note}>Invite sent, not joined yet</span>
                  </div>
                  <form action={cancelInviteAction.bind(null, pool.poolId, invite.id)}>
                    <Button
                      type="submit"
                      kind="neutral"
                      aria-label={`Cancel invite for ${invite.email}`}
                    >
                      Cancel
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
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
                    detail={
                      request.claimName === null
                        ? maskEmail(request.email)
                        : // The no-break space keeps the dot off the start of a wrapped line.
                          `Wants the row “${request.claimName}”\u00a0· ${maskEmail(request.email)}`
                    }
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
