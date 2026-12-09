import { dark, light } from '@kickoff/tokens';

/** WCAG relative luminance of a `#rrggbb` colour, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}"`);
  const [r, g, b] = match.slice(1).map((part) => {
    const channel = Number.parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours, 1 (identical) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Below this, a shirt blurs into the card behind it and gets an outline. Graphics need 3:1 to
 * be fully accessible, but the team name always sits beside the shirt, so the shirt only has to
 * stay visible, not carry meaning on its own.
 */
export const OUTLINE_BELOW = 1.6;

/**
 * What the shirt sits on: a `card` (bg.surface), or the `picked` team box (accent.picked, black
 * in light and lime in dark).
 */
export type KitBackground = 'card' | 'picked';

const backgrounds = {
  card: { light: light.bgSurface, dark: dark.bgSurface },
  picked: { light: light.accentPicked, dark: dark.accentPicked },
} as const;

/** Which themes a kit colour needs an outline in, judged against what it sits on in each. */
export function kitOutline(
  colour: string,
  on: KitBackground = 'card',
): { light: boolean; dark: boolean } {
  return {
    light: contrast(colour, backgrounds[on].light) < OUTLINE_BELOW,
    dark: contrast(colour, backgrounds[on].dark) < OUTLINE_BELOW,
  };
}
