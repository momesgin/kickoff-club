import { colourDistance, contrast } from '../Shirt/kit-contrast.ts';

export interface SplitTeam {
  name: string;
  /** Home kit colour as `#rrggbb`. */
  colour: string;
  /** A second kit colour as `#rrggbb`, used for the away side when the two home kits clash. */
  altColour?: string;
  /** The pool's logo for this team, shown in place of the shirt (#211). */
  logo?: string;
}

/**
 * Kits closer than this (CIE76 delta E) read as the same colour side by side in a bar. Measured:
 * Arsenal and Man Utd reds are 9 apart, Chelsea and Everton blues 20, Liverpool and Arsenal reds
 * 23, Spurs navy and Chelsea blue 21 (all clash); Arsenal red and Villa claret are 70, Man City
 * sky blue and Chelsea blue 45 (fine).
 */
export const CLASH_BELOW = 30;

export function kitsClash(a: string, b: string): boolean {
  return colourDistance(a, b) < CLASH_BELOW;
}

/**
 * The fill for each side of the bar. Home always keeps its kit. When the away kit clashes with
 * it, away uses its second colour, and if that clashes too (or there is none), `undefined`, which
 * means the neutral chart colour.
 */
export function splitColours(
  home: SplitTeam,
  away: SplitTeam,
): { home: string; away: string | undefined } {
  if (!kitsClash(home.colour, away.colour)) return { home: home.colour, away: away.colour };
  const backup =
    away.altColour !== undefined && !kitsClash(home.colour, away.altColour)
      ? away.altColour
      : undefined;
  return { home: home.colour, away: backup };
}

const WHITE = '#ffffff';
const INK = '#17171c';

/** Whether a count on this fill reads better in white or in near-black ink. */
export function countTone(fill: string): 'light' | 'dark' {
  return contrast(fill, WHITE) >= contrast(fill, INK) ? 'light' : 'dark';
}
