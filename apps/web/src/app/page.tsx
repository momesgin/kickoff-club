import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../lib/auth/server.ts';
import { setTheme } from '../lib/theme/actions.ts';
import { parseTheme, themeCookie } from '../lib/theme/theme.ts';
import { ThemeSwitcher } from '../lib/theme/ThemeSwitcher.tsx';
import { signOut } from './actions.ts';
import styles from './page.module.css';

export default async function HomePage() {
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  if (user && !user.onboarded) redirect('/welcome');
  const theme = parseTheme(cookieStore.get(themeCookie)?.value);

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Kickoff Club</h1>
      {user ? (
        <>
          <p className={styles.lead}>Signed in as {user.name}. Pools and picks are coming soon.</p>
          <form action={signOut}>
            <button type="submit" className={styles.button}>
              Sign out
            </button>
          </form>
        </>
      ) : (
        <>
          <p className={styles.lead}>Weekly picks with friends, sealed until kickoff.</p>
          <Link href="/sign-in" className={styles.button}>
            Sign in
          </Link>
        </>
      )}
      <ThemeSwitcher current={theme} action={setTheme} />
    </main>
  );
}
