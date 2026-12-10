import { dark, fontSize, light, radius, space } from '@kickoff/tokens';

import type { CSSProperties } from 'react';

// Shared by every email template, so they all look like one product.

export const font =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const px = (value: number) => `${String(value)}px`;

/*
 * Email clients ignore CSS variables and most stylesheets, so styles are inline, from the raw
 * token values. Clients that honour `prefers-color-scheme` (Apple Mail, iOS, Outlook for Mac)
 * switch to the dark values through the classes below; the rest show the light version or apply
 * their own dark mode, which the plain colours survive.
 */
export const darkCss = `
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .kc-page { background-color: ${dark.bgPage} !important; }
    .kc-card { background-color: ${dark.bgSurface} !important; border-color: ${dark.borderDefault} !important; }
    .kc-row { background-color: ${dark.bgSunken} !important; }
    .kc-text { color: ${dark.textPrimary} !important; }
    .kc-muted { color: ${dark.textSecondary} !important; }
    .kc-picked { background-color: ${dark.accentPicked} !important; color: ${dark.textOnPicked} !important; }
  }
`;

/** The frame of an email: page, dark header with the brand, card, title, lead, button, footer. */
export const base = {
  page: { padding: px(space['16']), backgroundColor: light.bgPage, fontFamily: font },
  header: {
    backgroundColor: light.bgHeaderStart,
    borderRadius: `${px(radius.lg)} ${px(radius.lg)} 0 0`,
    padding: `${px(space['16'])} ${px(space['20'])}`,
  },
  brand: {
    margin: 0,
    color: light.textOnHeader,
    fontSize: px(fontSize['17']),
    fontWeight: 700,
    lineHeight: '1.2',
  },
  card: {
    backgroundColor: light.bgSurface,
    border: `1px solid ${light.borderDefault}`,
    borderTop: 'none',
    borderRadius: `0 0 ${px(radius.lg)} ${px(radius.lg)}`,
    padding: px(space['20']),
  },
  title: {
    margin: 0,
    color: light.textPrimary,
    fontSize: px(fontSize['24']),
    fontWeight: 700,
    lineHeight: '1.2',
  },
  lead: {
    margin: `${px(space['8'])} 0 0`,
    color: light.textSecondary,
    fontSize: px(fontSize['15']),
    lineHeight: '1.45',
  },
  button: {
    display: 'inline-block',
    backgroundColor: light.actionPrimaryBg,
    color: light.actionPrimaryText,
    borderRadius: px(radius.md),
    padding: `${px(space['12'])} ${px(space['20'])}`,
    fontSize: px(fontSize['15']),
    fontWeight: 700,
    textDecoration: 'none',
  },
  footer: {
    margin: `${px(space['16'])} ${px(space['4'])} 0`,
    color: light.textSecondary,
    fontSize: px(fontSize['12']),
    lineHeight: '1.5',
  },
} satisfies Record<string, CSSProperties>;
