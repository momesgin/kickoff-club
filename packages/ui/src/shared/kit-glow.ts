import { kitGlow, liveGlow } from '../Shirt/kit-contrast.ts';

import type { CSSProperties } from 'react';

/**
 * The custom properties for a raised card's kit glow (`raised-card.module.css`): the home and
 * away glow colour in each theme. A kit with no glow in a theme gets no property there.
 */
export function kitGlowStyle(homeColour: string, awayColour: string): CSSProperties {
  const home = kitGlow(homeColour);
  const away = kitGlow(awayColour);
  const entries: [string, string | undefined][] = [
    ['--kit-glow-home-light', home.light],
    ['--kit-glow-home-dark', home.dark],
    ['--kit-glow-away-light', away.light],
    ['--kit-glow-away-dark', away.dark],
  ].filter((entry): entry is [string, string] => entry[1] !== undefined);
  return Object.fromEntries(entries);
}

/** The second in its motion a live card starts at, from its two kit colours. */
export function liveStart(homeColour: string, awayColour: string): number {
  return Number.parseInt(`${homeColour}${awayColour}`.replaceAll('#', ''), 16) % 12;
}

/**
 * The custom properties for a live card's moving glow (`kitGlowLive` in `raised-card.module.css`):
 * the same colours, stronger, and where in the motion the card starts, so several live cards on
 * a page don't move in step.
 */
export function liveGlowStyle(homeColour: string, awayColour: string): CSSProperties {
  const home = liveGlow(homeColour);
  const away = liveGlow(awayColour);
  return {
    '--kit-glow-home-light': home.light,
    '--kit-glow-home-dark': home.dark,
    '--kit-glow-away-light': away.light,
    '--kit-glow-away-dark': away.dark,
    '--live-glow-delay': `-${String(liveStart(homeColour, awayColour))}s`,
  } as CSSProperties;
}
