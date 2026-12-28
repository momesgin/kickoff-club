import { dark, light } from '@kickoff/tokens';

type Triple = [number, number, number];

/** The red, green and blue of a `#rrggbb` colour as linear light, 0 to 1. */
function linearRgb(hex: string): Triple {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}"`);
  return match.slice(1).map((part) => {
    const channel = Number.parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as Triple;
}

/** WCAG relative luminance of a `#rrggbb` colour, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = linearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** CIE L*a*b* (D65 white), where distances roughly match how different colours look. */
export function lab(hex: string): Triple {
  const [r, g, b] = linearRgb(hex);
  const xyz: Triple = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883,
  ];
  const [fx, fy, fz] = xyz.map((t) =>
    t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 / 116) * t + 16 / 116,
  ) as Triple;
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * How different two colours look (CIE76 delta E). About 2 is barely noticeable; red against
 * green is over 100. Unlike the contrast ratio, it also tells apart colours of equal brightness.
 */
export function colourDistance(a: string, b: string): number {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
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
 * What the shirt sits on: a `card` (bg.surface), or the `picked` team box (pick-box.bg, black
 * in light and a raised grey in dark).
 */
export type KitBackground = 'card' | 'picked';

const backgrounds = {
  card: { light: light.bgSurface, dark: dark.bgSurface },
  picked: { light: light.pickBoxBg, dark: dark.pickBoxBg },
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

/** The `#rrggbb` colour for CIE L*a*b* values. Channels outside sRGB are clipped. */
export function labToHex([l, a, b]: Triple): string {
  const fy = (l + 16) / 116;
  const [fx, fz] = [fy + a / 500, fy - b / 200];
  const [x, y, z] = [fx, fy, fz].map((t) =>
    t ** 3 > 216 / 24389 ? t ** 3 : (t - 16 / 116) / (24389 / 27 / 116),
  ) as Triple;
  const [xd, zd] = [x * 0.95047, z * 1.08883];
  const linear = [
    3.2406 * xd - 1.5372 * y - 0.4986 * zd,
    -0.9689 * xd + 1.8758 * y + 0.0415 * zd,
    0.0557 * xd - 0.204 * y + 1.057 * zd,
  ];
  return `#${linear
    .map((channel) => {
      const c = Math.min(1, Math.max(0, channel));
      const encoded = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(encoded * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
}

/**
 * A kit glows at least this far from a dark card (#501). Below it, the glow uses a lighter tone
 * of the same colour. The reds, which glow well, are about 3.2.
 */
export const GLOW_CONTRAST_ON_DARK = 2.5;

/** Below this Lab chroma a kit is black, white or grey; lifting it would only grey the card. */
const NEUTRAL_CHROMA = 15;

/**
 * The colour a kit glows in on a match card, in each theme; `undefined` for no glow. A kit that
 * would vanish on the dark card glows in a lighter tone of its own colour (claret stays claret).
 * Black kits on dark and white kits on light get no glow.
 */
export function kitGlow(colour: string): { light: string | undefined; dark: string | undefined } {
  const [l, a, b] = lab(colour);
  const neutral = Math.hypot(a, b) < NEUTRAL_CHROMA;
  let darkGlow: string | undefined = colour;
  if (contrast(colour, dark.bgSurface) < GLOW_CONTRAST_ON_DARK) {
    darkGlow = undefined;
    if (!neutral) {
      for (let lifted = Math.ceil(l); lifted <= 100; lifted += 1) {
        const candidate = labToHex([lifted, a, b]);
        if (contrast(candidate, dark.bgSurface) >= GLOW_CONTRAST_ON_DARK) {
          darkGlow = candidate;
          break;
        }
      }
    }
  }
  return {
    light: contrast(colour, light.bgSurface) < OUTLINE_BELOW ? undefined : colour,
    dark: darkGlow,
  };
}

/** The strongest a live card's moving colour gets, 0 to 1, however dark or bright the kit is. */
const LIVE_GLOW_MAX = { light: 0.34, dark: 0.78 } as const;

/** Text on a live card keeps at least this much contrast where one kit colour is at its fullest. */
export const LIVE_TEXT_CONTRAST = 6.5;

/** `colour` at `alpha` on top of `under`, as `#rrggbb`. */
function blend(colour: string, under: string, alpha: number): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(colour, i) * alpha + channel(under, i) * (1 - alpha)))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** The colour with as much alpha as the card's text allows, as `#rrggbbaa`. */
function withLiveAlpha(colour: string, card: string, text: string, max: number): string {
  let percent = Math.round(max * 100);
  while (percent > 0 && contrast(blend(colour, card, percent / 100), text) < LIVE_TEXT_CONTRAST) {
    percent -= 1;
  }
  return `${colour.toLowerCase()}${Math.round(percent * 2.55)
    .toString(16)
    .padStart(2, '0')}`;
}

/**
 * The colour that moves behind a live match card, in each theme. It is the kit's glow colour,
 * much stronger, but never so strong that the text on it gets hard to read: pale kits come out
 * fainter. A kit with no glow in a theme moves in grey, so both sides of a live card move.
 */
export function liveGlow(colour: string): { light: string; dark: string } {
  const glow = kitGlow(colour);
  return {
    light: withLiveAlpha(
      glow.light ?? light.chartBarMuted,
      light.bgCardRaisedEnd,
      light.textPrimary,
      LIVE_GLOW_MAX.light,
    ),
    dark: withLiveAlpha(
      glow.dark ?? dark.textSecondary,
      dark.bgCardRaisedStart,
      dark.textPrimary,
      LIVE_GLOW_MAX.dark,
    ),
  };
}
