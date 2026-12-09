'use server';

import { cookies } from 'next/headers';

import { isTheme, themeCookie, themeCookieMaxAge } from './theme.ts';

/**
 * Saves the theme choice. A server action, so the switcher is a plain form that works before
 * JavaScript loads (or without it).
 */
export async function setTheme(formData: FormData): Promise<void> {
  const theme = formData.get('theme');
  if (!isTheme(theme)) return;

  const store = await cookies();
  if (theme === 'system') {
    store.delete(themeCookie);
    return;
  }
  store.set(themeCookie, theme, {
    maxAge: themeCookieMaxAge,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    path: '/',
  });
}
