import { cookies } from 'next/headers';

import { setTheme } from '../lib/theme/actions.ts';
import { parseTheme, themeCookie } from '../lib/theme/theme.ts';
import { ThemeSwitcher } from '../lib/theme/ThemeSwitcher.tsx';
import styles from './page.module.css';

export default async function HomePage() {
  const theme = parseTheme((await cookies()).get(themeCookie)?.value);

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Kickoff Club</h1>
      <p className={styles.lead}>Weekly picks with friends, sealed until kickoff. Coming soon.</p>
      <ThemeSwitcher current={theme} action={setTheme} />
    </main>
  );
}
