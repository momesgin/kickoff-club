import { kitGlow } from '../Shirt/kit-contrast.ts';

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
  return Object.fromEntries(entries) as CSSProperties;
}
