'use server';

import { cookies } from 'next/headers';

import { isTheme, themeCookie, themeCookieMaxAge } from './theme.ts';

/**
 * Saves the theme choice. A server action, so the switcher is a plain form that works before
 * JavaScript loads (or without it). System is saved too: with no cookie the default (dark)
 * applies, not the device setting.
 */
export async function setTheme(formData: FormData): Promise<void> {
  const theme = formData.get('theme');
  if (!isTheme(theme)) return;

  const store = await cookies();
  store.set(themeCookie, theme, {
    maxAge: themeCookieMaxAge,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    path: '/',
  });
}
