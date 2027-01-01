import { Logo, PoolLogo } from '@kickoff/ui';
import Image from 'next/image';

import { approver, inviteLead, inviteMeta } from '../../lib/pools/invite.ts';
import { poolLogo } from '../../lib/pools/pool-logo.ts';
import { LegalNote } from '../_legal/LegalNote.tsx';
import { EmailSignIn } from './EmailSignIn.tsx';
import { GoogleButton } from './GoogleButton.tsx';
import styles from './Landing.module.css';
import deskDark from './previews/desk-dark.webp';
import deskLight from './previews/desk-light.webp';
import picksDark from './previews/picks-dark.webp';
import picksLight from './previews/picks-light.webp';
import resultsDark from './previews/results-dark.webp';
import resultsLight from './previews/results-light.webp';
import tableDark from './previews/table-dark.webp';
import tableLight from './previews/table-light.webp';

import type { PoolInvite } from '@kickoff/db';

export interface LandingProps {
  /** Hide the Google button when it isn't configured (local development without keys). */
  readonly googleEnabled: boolean;
  /** Arrived from a pool's invite link: show who invited them and to what. */
  readonly invite?: PoolInvite;
  /** The invite link's code, so the invite card can show the pool's uploaded logo. */
  readonly inviteCode?: string;
  /** Arrived from an invite link that no longer works (wrong, or the admin made a new one). */
  readonly inviteGone?: boolean;
}

/**
 * The app previews: screenshots of the app itself (My picks, Results and a league table on a
 * phone, My picks on a computer) with made-up players, because the landing page is public and
 * never shows real names. Each comes in both themes; CSS shows the one that matches.
 */
const previews = {
  results: { light: resultsLight, dark: resultsDark },
  picks: { light: picksLight, dark: picksDark },
  table: { light: tableLight, dark: tableDark },
  desk: { light: deskLight, dark: deskDark },
} as const;

/** Phone screens take about half the screen width on a phone, and a fixed size from tablets. */
const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

const phoneSizes = '(min-width: 64rem) 14rem, (min-width: 40rem) 18rem, 50vw';

function Screen({
  shot,
  sizes,
  className,
}: {
  readonly shot: keyof typeof previews;
  readonly sizes: string;
  readonly className?: string | undefined;
}) {
  const { light, dark } = previews[shot];
  // Both themes are in the page and CSS hides one. Lazy loading means a hidden image is never
  // downloaded, so each visitor fetches only the screens for their theme. The pictures are
  // described once, on the showcase, so each image has an empty alt.
  return (
    <div className={className}>
      <Image src={light} alt="" sizes={sizes} className={styles.light} />
      <Image src={dark} alt="" sizes={sizes} className={styles.dark} />
    </div>
  );
}

/**
 * The first page people see, signed out (Penpot `ideas / landing page`, idea A). Phones and
 * tablets: the logo, headline and three app screens fanned out above the buttons. From 1024px: the
 * words and buttons on the left, the desktop app in a browser window and a phone on the right.
 * The whole page follows the theme (#144).
 */
export function Landing({ googleEnabled, invite, inviteCode, inviteGone = false }: LandingProps) {
  return (
    <div className={cx(styles.page, invite && styles.invite)}>
      <main className={styles.main}>
        <div className={styles.lead}>
          <Logo wordmark className={styles.logo} />

          {invite && (
            <section className={styles.card} aria-label="Your invite">
              <span className={styles.poolLogo}>
                <PoolLogo {...poolLogo(invite, inviteCode)} />
              </span>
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
              This invite link doesn&apos;t work anymore. Ask the league admin for a new one.
            </p>
          )}

          {invite ? (
            <h1 className={styles.headline}>
              Sign in. Pick. <span className={styles.accent}>Join in.</span>
            </h1>
          ) : (
            <h1 className={styles.headline}>
              Pick. Seal. <span className={styles.accent}>Win.</span>
            </h1>
          )}

          <p className={styles.body}>
            {invite ? (
              <>
                New here? Signing in creates your account.{' '}
                {invite.needsApproval
                  ? `Then ${approver(invite)} approves your request and you’re in.`
                  : 'Then press Join league and you’re in.'}
              </>
            ) : (
              'Picks for every matchweek with your friends. Sealed until kickoff, even from the admin.'
            )}
          </p>
          <p className={styles.free}>
            Free to play. Not a betting app: we never take or pay out money.
          </p>
        </div>

        {/* One short description for screen readers, instead of one per picture. */}
        <div
          className={styles.showcase}
          role="img"
          aria-label="Kickoff Club on a phone and a computer: your score picks, the results and a league table"
        >
          <div className={styles.fan}>
            <Screen shot="results" sizes={phoneSizes} className={cx(styles.phone, styles.left)} />
            <Screen shot="table" sizes={phoneSizes} className={cx(styles.phone, styles.right)} />
            <Screen shot="picks" sizes={phoneSizes} className={cx(styles.phone, styles.front)} />
          </div>
          <div className={styles.desktop}>
            <div className={styles.browser}>
              <div className={styles.toolbar} aria-hidden>
                <span className={styles.dots} />
                <span className={styles.address}>Kickoff Club</span>
              </div>
              <Screen
                shot="desk"
                sizes="(min-width: 64rem) 60vw, 1px"
                className={styles.deskScreen}
              />
            </div>
            <Screen
              shot="results"
              sizes={phoneSizes}
              className={cx(styles.phone, styles.deskPhone)}
            />
          </div>
        </div>

        <div className={styles.actions}>
          {googleEnabled && <GoogleButton />}
          <EmailSignIn primary={!googleEnabled} />
          <p className={styles.footnote}>
            {invite
              ? 'No password needed.'
              : 'New here? Signing in creates your account, no password.'}
          </p>
          <LegalNote className={styles.footnote} />
        </div>
      </main>
    </div>
  );
}
