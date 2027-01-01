import { findInviteCode, findJoinMode, listEmailInvites } from '@kickoff/db';
import { Button, Icon } from '@kickoff/ui';
import { headers } from 'next/headers';
import Image from 'next/image';

import { env } from '../../../../env.ts';
import { database } from '../../../../lib/db.ts';
import { inviteUrl, isPhoneBrowser, whatsAppShareUrl } from '../../../../lib/pools/invite.ts';
import { CopyButton } from '../../../_shared/CopyButton.tsx';
import { cancelInviteAction } from './actions.ts';
import { EmailInviteForm } from './EmailInviteForm.tsx';
import styles from './invite.module.css';
import { WhatsAppButton } from './WhatsAppButton.tsx';

import type { JoinMode } from '@kickoff/db';

const linkNotes: Record<JoinMode, string> = {
  link: 'Anyone with the link joins at once, so share it only with people you want in. The admin can turn on approval in Settings.',
  approval:
    'Anyone with the link can ask to join. You approve each request, so a forwarded link can’t let strangers in.',
  public: 'This league is public, so anyone can join at once, with or without the link.',
};

/**
 * The ways to invite players: the league's link, its QR code, and email. On the Invite players
 * page each has its own card; in the popup over Members (#708) they sit on the popup itself.
 * The caller checks that the viewer runs the league.
 */
export async function InviteContent({
  poolId,
  poolName,
  popup = false,
}: {
  readonly poolId: string;
  readonly poolName: string;
  readonly popup?: boolean;
}) {
  const { db } = database();
  const [code, joinMode, emailInvites, requestHeaders] = await Promise.all([
    findInviteCode(db, poolId),
    findJoinMode(db, poolId),
    listEmailInvites(db, poolId),
    headers(),
  ]);
  if (code === undefined || joinMode === undefined) return null;
  const qrHref = `/leagues/${poolId}/invite/qr.svg`;
  const link = inviteUrl(env().appUrl, code);
  const phone = isPhoneBrowser(requestHeaders.get('user-agent') ?? '');

  return (
    <div className={popup ? styles.popup : styles.content}>
      <section className={styles.card} aria-labelledby="invite-link">
        <h2 id="invite-link" className={styles.label}>
          Invite link
        </h2>
        <p className={styles.link}>{link}</p>
        <div className={styles.buttons}>
          <CopyButton text={link} label="Copy link" />
          <WhatsAppButton url={whatsAppShareUrl(poolName, link, phone)} phone={phone} />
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
            <p className={styles.note}>Show it on your screen at the pub, or save it to print.</p>
            <a href={`${qrHref}?download`} download className={styles.saveLink}>
              <Icon name="download" size="sm" />
              Save QR code
            </a>
          </div>
        </div>
        <p className={styles.note}>{linkNotes[joinMode]}</p>
      </section>

      <section className={styles.section} aria-labelledby="by-email">
        <h2 id="by-email" className={styles.overline}>
          Invite by email
        </h2>
        <div className={styles.card}>
          <EmailInviteForm poolId={poolId} />
        </div>
        {emailInvites.length > 0 && (
          <ul className={styles.list} aria-label="Invited by email">
            {emailInvites.map((invite) => (
              <li key={invite.id} className={styles.invited}>
                <div className={styles.invitedText}>
                  <span className={styles.invitedEmail}>{invite.email}</span>
                  <span className={styles.note}>Invite sent, not joined yet</span>
                </div>
                <form action={cancelInviteAction.bind(null, poolId, invite.id)}>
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
    </div>
  );
}
