import { findPoolInvite, type PoolInvite } from '@kickoff/db';
import { AppHeader, buttonClassName, EmptyState, Icon } from '@kickoff/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { AppLink } from '../../../lib/nav.tsx';
import { poolHref } from '../../../lib/pools/current.ts';
import {
  approver,
  invitePreviewMeta,
  inviteRules,
  looksLikeInviteCode,
} from '../../../lib/pools/invite.ts';
import { loadJoinState } from '../../../lib/pools/join.ts';
import { Landing } from '../../_landing/Landing.tsx';
import styles from '../join.module.css';
import { JoinBody } from './JoinBody.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Join a pool',
  // Invite links are private: keep them out of search engines even if one gets posted publicly.
  robots: { index: false, follow: false },
};

/**
 * A pool's invite link. Signed out, it is the landing page with who invited you and to what;
 * signing in comes back here (see `kc-invite`). Signed in, it shows the pool and its rules with
 * "Ask to join", or the request waiting for the admin (Penpot `phone / join`, `join-waiting`).
 */
export default async function JoinPage({ params }: PageProps<'/join/[code]'>) {
  const [{ code }, user] = await Promise.all([params, getCurrentUser()]);

  if (!user) {
    const invite = looksLikeInviteCode(code) ? await findPoolInvite(database().db, code) : null;
    return invite ? (
      <Landing googleEnabled={isGoogleEnabled()} invite={invite} />
    ) : (
      <Landing googleEnabled={isGoogleEnabled()} inviteGone />
    );
  }
  if (!user.onboarded) redirect('/welcome');

  const state = await loadJoinState(code, user.id);
  if (state.kind === 'member') redirect(poolHref(state.invite.poolId));

  return (
    <div className={styles.screen}>
      <AppHeader
        variant="back"
        title="Join a pool"
        backHref="/pools"
        backLabel="Back to Your pools"
        linkAs={AppLink}
      />
      {state.kind === 'open' || state.kind === 'invited' ? (
        <JoinBody
          code={code}
          invited={state.kind === 'invited'}
          adminName={state.invite.adminName ?? 'The admin'}
          claimable={state.claimable}
        >
          <PoolPreview invite={state.invite} />
        </JoinBody>
      ) : (
        <>
          <main className={styles.main}>
            {state.kind === 'gone' ? (
              <EmptyState
                icon="info"
                heading="This invite link doesn’t work"
                body="It may be mistyped, or the admin made a new one. Ask them for the current link."
                action={
                  <Link href="/join" className={buttonClassName({ kind: 'outline' })}>
                    Enter a link or code
                  </Link>
                }
              />
            ) : (
              <>
                <PoolPreview invite={state.invite} />
                <section className={styles.waiting} aria-labelledby="waiting-title">
                  <span className={styles.waitingIcon}>
                    <Icon name="info" />
                  </span>
                  <h2 id="waiting-title" className={styles.waitingTitle}>
                    Waiting for {approver(state.invite)} to approve
                  </h2>
                  <p className={styles.meta}>
                    {state.claimName === null
                      ? 'You asked to join.'
                      : `You asked to take over the row “${state.claimName}”. ${approver(state.invite)} will check it’s you.`}{' '}
                    Your pools shows it as “Pending” until you’re in.
                  </p>
                </section>
              </>
            )}
          </main>
          {state.kind === 'pending' && (
            <div className={styles.actions}>
              <Link href="/pools" className={buttonClassName({ kind: 'outline', fullWidth: true })}>
                Back to your pools
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PoolPreview({ invite }: { readonly invite: PoolInvite }) {
  const initial = (Array.from(invite.poolName.trim())[0] ?? '').toLocaleUpperCase();
  return (
    <section className={styles.card} aria-label="The pool">
      <div className={styles.pool}>
        <span className={styles.tile} aria-hidden="true">
          {initial}
        </span>
        <div className={styles.poolText}>
          <h2 className={styles.poolName} dir="auto">
            {invite.poolName}
          </h2>
          <p className={styles.meta}>{invitePreviewMeta(invite)}</p>
        </div>
      </div>
      <ul className={styles.rules} aria-label="Rules">
        {inviteRules(invite).map((rule) => (
          <li key={rule} className={styles.rule}>
            <Icon name="check" className={styles.ruleIcon} />
            <span dir="auto">{rule}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
