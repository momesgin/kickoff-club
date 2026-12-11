import { Avatar, Badge, buttonClassName, Icon, Logo, Movement } from '@kickoff/ui';
import Link from 'next/link';

import { approver, inviteLead, inviteMeta } from '../../lib/pools/invite.ts';
import { GoogleButton } from './GoogleButton.tsx';
import styles from './Landing.module.css';

import type { PoolInvite } from '@kickoff/db';

export interface LandingProps {
  /** Hide the Google button when it isn't configured (local development without keys). */
  readonly googleEnabled: boolean;
  /** Arrived from a pool's invite link: show who invited them and to what. */
  readonly invite?: PoolInvite;
  /** Arrived from an invite link that no longer works (wrong, or the admin made a new one). */
  readonly inviteGone?: boolean;
}

/**
 * Made-up players for the preview table. The landing page is public, so it never shows real
 * names, and the numbers only need to look like a pool mid-season.
 */
const exampleTable = [
  { rank: 1, name: 'Sam (you)', change: 2, points: 87 },
  { rank: 2, name: 'Priya', change: -1, points: 85 },
  { rank: 3, name: 'Jordan', change: 2, points: 84 },
  { rank: 4, name: 'Alex', change: -1, points: 83 },
] as const;

const reasons = [
  'Sealed till kickoff, even from the admin',
  'Results and the table update themselves',
  'Free. Invite your group with one link',
] as const;

/**
 * The first page people see, signed out (Penpot `phone / sign-in`, `phone / sign-in-invite` and
 * `desktop / sign-in`). It is always on the dark header colours, in both themes.
 */
export function Landing({ googleEnabled, invite, inviteGone = false }: LandingProps) {
  const emailLink = (
    <Link
      href="/sign-in"
      className={buttonClassName({
        kind: googleEnabled ? 'outline-on-dark' : 'primary',
        fullWidth: true,
      })}
    >
      <Icon name="mail" />
      Continue with email
    </Link>
  );

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <Logo wordmark />
        <Link href="/sign-in" className={styles.signInLink}>
          Sign in
        </Link>
      </header>

      <main className={[styles.main, invite && styles.invite].filter(Boolean).join(' ')}>
        <div className={styles.lead}>
          {invite && (
            <section className={styles.card} aria-label="Your invite">
              <Avatar name={invite.adminName ?? invite.poolName} size="lg" />
              <div className={styles.inviteText}>
                <p className={styles.muted}>{inviteLead(invite)}</p>
                <p className={styles.poolName} dir="auto">
                  {invite.poolName}
                </p>
                <p className={styles.muted}>{inviteMeta(invite)}</p>
              </div>
            </section>
          )}
          {inviteGone && (
            <p className={styles.card} role="status">
              This invite link doesn&apos;t work anymore. Ask the pool admin for a new one.
            </p>
          )}

          {invite ? (
            <h1 className={styles.headline}>
              <span>Sign in.</span> <span>Pick.</span>{' '}
              <span className={styles.accent}>Join in.</span>
            </h1>
          ) : (
            <h1 className={styles.headline}>
              <span>Pick.</span> <span>Seal.</span> <span className={styles.accent}>Win.</span>
            </h1>
          )}

          {invite ? (
            <p className={styles.body}>
              New here? Signing in creates your account. Then {approver(invite)} approves your
              request and you&apos;re in.
            </p>
          ) : (
            <>
              <p className={[styles.body, styles.phoneOnly].join(' ')}>
                Weekly picks with your friends. Picks stay sealed until kickoff, even from the
                admin.
              </p>
              <p className={[styles.body, styles.wideOnly].join(' ')}>
                Run a picks pool with your friends. One tap per match, picks sealed until kickoff,
                and a table that updates itself.
              </p>
            </>
          )}

          <div className={styles.actions}>
            {googleEnabled && <GoogleButton />}
            {emailLink}
            <p className={styles.footnote}>
              {invite
                ? 'Free, no password.'
                : 'Free. New here? Signing in creates your account, no password.'}
            </p>
          </div>
        </div>

        <div className={styles.showcase}>
          <figure className={[styles.card, styles.example].join(' ')}>
            <figcaption className={styles.tableHead}>
              <span className={styles.overline}>Example pool · Matchweek 15</span>
              <Badge kind="danger">Live</Badge>
            </figcaption>
            <table className={styles.table}>
              <thead className={styles.visuallyHidden}>
                <tr>
                  <th scope="col">Rank</th>
                  <th scope="col">Player</th>
                  <th scope="col">Movement</th>
                  <th scope="col">Points</th>
                </tr>
              </thead>
              <tbody>
                {exampleTable.map((row) => (
                  <tr key={row.rank}>
                    <td className={styles.rank}>{row.rank}</td>
                    <td className={styles.player}>{row.name}</td>
                    <td>
                      <Movement change={row.change} />
                    </td>
                    <td className={styles.points}>{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </figure>

          <ul className={styles.reasons}>
            {reasons.map((reason) => (
              <li key={reason} className={styles.reason}>
                <Icon name="check" className={styles.check} />
                {reason}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
