import { buttonClassName } from '@kickoff/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { appNameFor, getCurrentUser } from '../../lib/auth/server.ts';
import styles from '../sign-in/auth.module.css';
import { ConnectForm } from './ConnectForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Connect an app' };

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null);

/** The address the app sends you back to, as a host: claude.ai, or 127.0.0.1 for a local app. */
const hostOf = (uri: string | null) => {
  if (!uri) return null;
  try {
    return new URL(uri).hostname;
  } catch {
    return null;
  }
};

/**
 * An AI app asks to read your Kickoff Club (#48). The app was sent here, signed in, by the
 * OAuth flow; Allow or Don't allow sends the browser back to it.
 */
export default async function ConnectPage({ searchParams }: PageProps<'/connect'>) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const clientId = one(params.client_id);
  const host = hostOf(one(params.redirect_uri));
  const name = clientId && host && one(params.sig) ? await appNameFor(clientId) : null;

  if (!name || !host) {
    return (
      <main className={styles.main}>
        <div className={styles.intro}>
          <h1 className={styles.title}>This link doesn&apos;t work</h1>
          <p className={styles.text}>
            Go back to the app and connect Kickoff Club again from there.
          </p>
        </div>
        <Link href="/" className={buttonClassName({ kind: 'outline', fullWidth: true })}>
          Go to Kickoff Club
        </Link>
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1 className={styles.title}>Let {name} read your Kickoff Club?</h1>
        <p className={styles.text}>
          It will see your leagues, picks, fixtures and standings as {user.email}. It can&apos;t
          make picks or change anything.
        </p>
      </div>
      <ConnectForm />
      <p className={styles.footnote}>
        After you answer, you go back to {host}. Only allow apps you started connecting yourself.
      </p>
    </main>
  );
}
