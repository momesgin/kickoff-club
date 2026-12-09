import { Inter, Space_Grotesk } from 'next/font/google';

// next/font downloads the fonts at build time and serves them from our own domain, so visitors'
// browsers never contact Google (better for privacy, and the CSP can stay `font-src 'self'`).

export const displayFont = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

export const bodyFont = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});
