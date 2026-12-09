import { themes } from './theme.ts';
import styles from './ThemeSwitcher.module.css';

import type { Theme } from './theme.ts';

const labels: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

interface ThemeSwitcherProps {
  readonly current: Theme;
  readonly action: (formData: FormData) => Promise<void>;
}

/**
 * Three buttons in a plain form. Submitting calls the server action, which sets the cookie and
 * re-renders the page with the new theme. Works without JavaScript.
 *
 * TEMPORARY home: the real control is the theme setting on the profile page (#32).
 */
export function ThemeSwitcher({ current, action }: ThemeSwitcherProps) {
  return (
    <form action={action} className={styles.switcher} aria-label="Theme">
      {themes.map((theme) => (
        <button
          key={theme}
          type="submit"
          name="theme"
          value={theme}
          aria-pressed={theme === current}
          className={styles.option}
        >
          {labels[theme]}
        </button>
      ))}
    </form>
  );
}
