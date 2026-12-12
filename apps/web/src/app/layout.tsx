import { light } from '@kickoff/tokens';
import { cookies } from 'next/headers';

import { parseTheme, themeAttribute, themeCookie } from '../lib/theme/theme.ts';
import { InstallPromptListener } from './_install/InstallPromptListener.tsx';
import { bodyFont, displayFont } from './fonts.ts';
import { StatusBarStrip } from './StatusBarStrip.tsx';

import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@kickoff/tokens/tokens.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Kickoff Club', template: '%s · Kickoff Club' },
  description: 'Weekly sports picks with friends, sealed until kickoff.',
  // Private pools: keep the app out of search results until there is a public landing page.
  robots: { index: false, follow: false },
  // Added to an iPhone's home screen, it opens in its own window with a dark status bar over the
  // dark header (#53). The manifest covers other browsers.
  appleWebApp: { capable: true, title: 'Kickoff Club', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  // The page fills the whole screen, under the status bar too, and pads itself with the
  // safe-area insets (globals.css). With the plain "black" status bar, iOS places the page below
  // the bar and sometimes sizes it as if the bar wasn't there after a relaunch, which pushed the
  // bottom nav off the screen (#249).
  viewportFit: 'cover',
  // The header colour in both themes, like the manifest: every page starts with the dark header.
  // Browsers that colour their bar with it use the dark header colour (#259). iOS 26 and later
  // ignore it, so StatusBarStrip sets that colour on the iPhone (#271). A meta tag can't read a
  // CSS variable, so this is the token's raw value (the same in both themes).
  themeColor: light.bgHeaderStart,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the theme cookie here means the server sends the right colours in the first response:
  // no script runs before paint, so there is nothing to flash.
  const theme = parseTheme((await cookies()).get(themeCookie)?.value);

  return (
    <html
      lang="en"
      data-theme={themeAttribute(theme)}
      className={`${displayFont.variable} ${bodyFont.variable}`}
    >
      <body>
        <StatusBarStrip />
        {children}
        <InstallPromptListener />
      </body>
    </html>
  );
}
