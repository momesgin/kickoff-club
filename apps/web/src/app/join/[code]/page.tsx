import { findPoolInvite, type PoolInvite } from '@kickoff/db';
import { AppHeader, buttonClassName, EmptyState, Icon, Notice, PoolLogo } from '@kickoff/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getCurrentUser, isGoogleEnabled } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { AppLink } from '../../../lib/nav.tsx';
import { picksHref } from '../../../lib/pools/current.ts';
import {
  approver,
  invitePreviewMeta,
  inviteRules,
  looksLikeInviteCode,
} from '../../../lib/pools/invite.ts';
import { loadJoinState } from '../../../lib/pools/join.ts';
import { poolLogo } from '../../../lib/pools/pool-logo.ts';
import { Landing } from '../../_landing/Landing.tsx';
import styles from '../join.module.css';
import { AskToJoin } from './AskToJoin.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Join a league',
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
      <Landing googleEnabled={isGoogleEnabled()} invite={invite} inviteCode={code} />
    ) : (
      <Landing googleEnabled={isGoogleEnabled()} inviteGone />
    );
  }
  if (!user.onboarded) redirect('/welcome');

  const state = await loadJoinState(code, user.id);
  if (state.kind === 'member') redirect(picksHref);

  return (
    <div className={styles.screen}>
      <AppHeader
        variant="back"
        title="Join a league"
        backHref="/leagues"
        backLabel="Back to Your leagues"
        linkAs={AppLink}
      />
      <main className={styles.main}>
        {state.kind === 'gone' ? (
          <EmptyState
            icon="info"
            heading="This invite link doesn’t work"
            body="It may be mistyped, or the admin made a new one. Ask them for the current link."
            action={
              <Link href="/leagues?join=1" className={buttonClassName({ kind: 'outline' })}>
                Enter a link or code
              </Link>
            }
          />
        ) : (
          <>
            <PoolPreview invite={state.invite} code={code} />
            {state.kind === 'closed' && (
              <Notice kind="info" icon="info">
                The {state.invite.seasonName} season of this league is over, so it can’t take new
                players. Ask {approver(state.invite)} about the next season.
              </Notice>
            )}
            {state.kind === 'invited' && (
              <Notice kind="info" icon="check">
                You were invited by email, so you’re in as soon as you join.
              </Notice>
            )}
            {state.kind === 'public' && (
              <Notice kind="info" icon="globe">
                This league is public, so you’re in as soon as you join.
              </Notice>
            )}
            {state.kind === 'pending' && (
              <section className={styles.waiting} aria-labelledby="waiting-title">
                <span className={styles.waitingIcon}>
                  <Icon name="info" />
                </span>
                <h2 id="waiting-title" className={styles.waitingTitle}>
                  Waiting for {approver(state.invite)} to approve
                </h2>
                <p className={styles.meta}>
                  You asked to join. Your leagues shows it as “Pending” until you’re in.
                </p>
              </section>
            )}
          </>
        )}
      </main>
      {(state.kind === 'open' || state.kind === 'invited' || state.kind === 'public') && (
        <AskToJoin code={code} invited={state.kind !== 'open'} />
      )}
      {(state.kind === 'pending' || state.kind === 'closed') && (
        <div className={styles.actions}>
          <Link href="/leagues" className={buttonClassName({ kind: 'outline', fullWidth: true })}>
            Back to your leagues
          </Link>
        </div>
      )}
    </div>
  );
}

function PoolPreview({ invite, code }: { readonly invite: PoolInvite; readonly code: string }) {
  return (
    <section className={styles.card} aria-label="The league">
      <div className={styles.pool}>
        <span className={styles.tile}>
          <PoolLogo {...poolLogo(invite, code)} />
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
