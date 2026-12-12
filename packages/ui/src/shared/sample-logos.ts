/**
 * Made-up round crests for stories, as data URIs. They stand in for the logos a pool's admin
 * uploads (#211); they are not any club's real logo.
 */
export const sampleLogo = (colour: string, letters: string, ink = '#ffffff'): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
      `<circle cx="32" cy="32" r="30" fill="${colour}" stroke="${ink}" stroke-width="4"/>` +
      `<text x="32" y="41" text-anchor="middle" font-family="sans-serif" font-size="24" ` +
      `font-weight="700" fill="${ink}">${letters}</text></svg>`,
  )}`;
