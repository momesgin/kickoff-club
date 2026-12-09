import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../lib/auth/server.ts';
import { setTheme } from '../lib/theme/actions.ts';
import { parseTheme, themeCookie } from '../lib/theme/theme.ts';
import { ThemeSwitcher } from '../lib/theme/ThemeSwitcher.tsx';
import styles from './page.module.css';

export default async function HomePage() {
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  if (user && !user.onboarded) redirect('/welcome');
  // Signed-in players start on their picks; this page is for everyone else until the landing
  // page (#31) replaces it.
  if (user) redirect('/picks');
  const theme = parseTheme(cookieStore.get(themeCookie)?.value);

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Kickoff Club</h1>
      <p className={styles.lead}>Weekly picks with friends, sealed until kickoff.</p>
      <Link href="/sign-in" className={styles.button}>
        Sign in
      </Link>
      <ThemeSwitcher current={theme} action={setTheme} />
    </main>
  );
}
