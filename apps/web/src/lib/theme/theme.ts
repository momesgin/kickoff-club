/** `system` follows the device setting; the others override it. */
export const themes = ['system', 'light', 'dark'] as const;
export type Theme = (typeof themes)[number];

/** Cookie that remembers the choice. Read on the server, so the first paint is already right. */
export const themeCookie = 'theme';

/** One year, in seconds. */
export const themeCookieMaxAge = 60 * 60 * 24 * 365;

export const isTheme = (value: unknown): value is Theme =>
  typeof value === 'string' && (themes as readonly string[]).includes(value);

/** Turns a cookie value (possibly missing or tampered with) into a theme. */
export const parseTheme = (value: string | undefined): Theme => (isTheme(value) ? value : 'system');

/**
 * The `data-theme` attribute for `<html>`. System gets none, so the CSS falls back to the
 * `prefers-color-scheme` media query and follows the device with no script at all.
 */
export const themeAttribute = (theme: Theme): 'light' | 'dark' | undefined =>
  theme === 'system' ? undefined : theme;
