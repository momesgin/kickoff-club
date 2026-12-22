import { findInviteCode, listEmailInvites } from '@kickoff/db';
import { Button, buttonClassName, Icon, Notice } from '@kickoff/ui';
import { headers } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { env } from '../../../../env.ts';
import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { poolHref } from '../../../../lib/pools/current.ts';
import { isPoolFinished } from '../../../../lib/pools/finished.ts';
import { inviteUrl, isPhoneBrowser, whatsAppShareUrl } from '../../../../lib/pools/invite.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { SubPageHeader } from '../../../_pool/SubPageHeader.tsx';
import { CopyButton } from '../../../_shared/CopyButton.tsx';
import { cancelInviteAction } from './actions.ts';
import { EmailInviteForm } from './EmailInviteForm.tsx';
import styles from './invite.module.css';
import { WhatsAppButton } from './WhatsAppButton.tsx';

import type { Metadata, Route } from 'next';

export const metadata: Metadata = { title: 'Invite players' };

/**
 * Invite players (the invite part of Penpot `phone / create-4` and the requests of
 * `phone / manage-members`): the pool's link to share, and the people waiting for approval.
 * Admins and co-admins only; to everyone else the page doesn't exist. Right after Create a pool
 * (`?created`) it ends with Done, which opens the new pool. Once the season is over the pool takes
 * no new players, so the page only says so (#412).
 */
export default async function InvitePage({
  params,
  searchParams,
}: PageProps<'/leagues/[poolId]/invite'>) {
  const [{ poolId }, { created }, user, requestHeaders] = await Promise.all([
    params,
    searchParams,
    requireUser(),
    headers(),
  ]);
  const { pool } = await loadPool(user.id, poolId);
  if (pool.role === 'player') notFound();

  const { db } = database();
  const [code, emailInvites, finished] = await Promise.all([
    findInviteCode(db, pool.poolId),
    listEmailInvites(db, pool.poolId),
    isPoolFinished(pool.poolId),
  ]);
  const qrHref = `/leagues/${pool.poolId}/invite/qr.svg`;
  if (code === undefined) notFound();
  const link = inviteUrl(env().appUrl, code);
  const phone = isPhoneBrowser(requestHeaders.get('user-agent') ?? '');

  return (
    <div className={styles.screen}>
      <SubPageHeader
        user={{ name: user.name }}
        title="Invite players"
        backHref={`/leagues/${pool.poolId}/manage/members` as Route}
        backLabel="Back to Members"
        active="leagues"
      />
      <main className={styles.main}>
        {finished ? (
          <Notice kind="info">This league’s season is over, so it can’t take new players.</Notice>
        ) : (
          <>
            <section className={styles.card} aria-labelledby="invite-link">
              <h2 id="invite-link" className={styles.label}>
                Invite link
              </h2>
              <p className={styles.link}>{link}</p>
              <div className={styles.buttons}>
                <CopyButton text={link} label="Copy link" />
                <WhatsAppButton url={whatsAppShareUrl(pool.poolName, link, phone)} phone={phone} />
              </div>
              <div className={styles.qr}>
                {/* Decorative here: the link above says the same, and screen readers can copy it. */}
                {/* Unoptimized: a small SVG from our own route, private to admins, never cached. */}
                {/* The spinner sits under the code and shows until the image paints over it (#167). */}
                <div className={styles.qrFrame}>
                  <span className={styles.qrSpinner} aria-hidden="true" />
                  <Image
                    src={qrHref}
                    alt=""
                    className={styles.qrImage}
                    width={96}
                    height={96}
                    unoptimized
                  />
                </div>
                <div className={styles.qrText}>
                  <p className={styles.qrTitle}>Scan to join</p>
                  <p className={styles.note}>
                    Show it on your screen at the pub, or save it to print.
                  </p>
                  <a href={`${qrHref}?download`} download className={styles.saveLink}>
                    <Icon name="download" size="sm" />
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

            <p className={styles.note}>
              Join requests wait in{' '}
              <Link href={`/leagues/${pool.poolId}/manage/members`} className={styles.textLink}>
                Manage › Members
              </Link>
              .
            </p>
          </>
        )}

        {created !== undefined && (
          <Link
            href={poolHref(pool.poolId)}
            className={buttonClassName({ kind: 'primary', fullWidth: true })}
          >
            Done
          </Link>
        )}
      </main>
    </div>
  );
}
