import { kitGlow, liveGlow } from '../Shirt/kit-contrast.ts';

import type { CSSProperties } from 'react';

interface GlowTeam {
  colour: string;
  logo?: string;
}

/** The weaker glow of a team with an uploaded logo. A team with a shirt gets no property. */
function logoGlow(home: GlowTeam, away: GlowTeam, opacity: string): Record<string, string> {
  return {
    ...(home.logo && { '--glow-home-opacity': opacity }),
    ...(away.logo && { '--glow-away-opacity': opacity }),
  };
}

/**
 * The custom properties for a raised card's kit glow (`raised-card.module.css`): the home and
 * away glow colour in each theme, weaker for a team with an uploaded logo. A kit with no glow in a
 * theme gets no property there.
 */
export function kitGlowStyle(homeTeam: GlowTeam, awayTeam: GlowTeam): CSSProperties {
  const home = kitGlow(homeTeam.colour);
  const away = kitGlow(awayTeam.colour);
  const entries: [string, string | undefined][] = [
    ['--kit-glow-home-light', home.light],
    ['--kit-glow-home-dark', home.dark],
    ['--kit-glow-away-light', away.light],
    ['--kit-glow-away-dark', away.dark],
  ].filter((entry): entry is [string, string] => entry[1] !== undefined);
  return {
    ...Object.fromEntries(entries),
    ...logoGlow(homeTeam, awayTeam, 'var(--opacity-kit-glow-logo)'),
  };
}

/** The second in its motion a live card starts at, from its two kit colours. */
export function liveStart(homeColour: string, awayColour: string): number {
  return Number.parseInt(`${homeColour}${awayColour}`.replaceAll('#', ''), 16) % 12;
}

/**
 * The custom properties for a live card's moving glow (`kitGlowLive` in `raised-card.module.css`):
 * the same colours, stronger, again weaker for a team with a logo, and where in the motion the card
 * starts, so several live cards on a page don't move in step.
 */
export function liveGlowStyle(homeTeam: GlowTeam, awayTeam: GlowTeam): CSSProperties {
  const home = liveGlow(homeTeam.colour);
  const away = liveGlow(awayTeam.colour);
  return {
    '--kit-glow-home-light': home.light,
    '--kit-glow-home-dark': home.dark,
    '--kit-glow-away-light': away.light,
    '--kit-glow-away-dark': away.dark,
    ...logoGlow(homeTeam, awayTeam, 'var(--opacity-live-glow-logo)'),
    '--live-glow-delay': `-${String(liveStart(homeTeam.colour, awayTeam.colour))}s`,
  } as CSSProperties;
}
