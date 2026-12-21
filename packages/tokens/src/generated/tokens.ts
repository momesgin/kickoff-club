// Generated from tokens.json by `pnpm --filter @kickoff/tokens generate`. Do not edit.

/** Primitive colours. Prefer the semantic `light` / `dark` colours. */
export const palette = {
  gray: {
    '0': '#ffffff',
    '50': '#f4f4f5',
    '100': '#ededf0',
    '200': '#e4e4e7',
    '300': '#d4d4d8',
    '400': '#a1a1aa',
    '600': '#52525b',
    '700': '#3f3f46',
    '750': '#303038',
    '850': '#26262e',
    '900': '#1e1e24',
    '925': '#17171c',
    '950': '#141418',
    '975': '#0f0f12',
  },
  lime: {
    '50': '#f4ffd6',
    '300': '#d6ff40',
    '400': '#c8ff00',
    '500': '#b4e600',
    '600': '#96bf00',
    '950': '#2b3314',
  },
  red: {
    '50': '#fbe0de',
    '300': '#ff8a80',
    '700': '#b3261e',
    '950': '#4a1f1e',
  },
  green: {
    '50': '#ddf2c4',
    '300': '#9bd66b',
    '700': '#2f6b00',
    '950': '#22401a',
  },
  amber: {
    '100': '#fdebc8',
    '300': '#f5c46b',
    '700': '#7a4b00',
    '950': '#3d2e0f',
  },
  purple: {
    '900': '#3d195b',
  },
} as const;

/** Semantic colours in the light theme. */
export const light = {
  bgPage: '#f4f4f5',
  bgSurface: '#ffffff',
  bgSunken: '#ededf0',
  bgHeaderStart: '#17171c',
  bgHeaderEnd: '#26262e',
  bgTile: '#17171c',
  bgYou: '#f4ffd6',
  bgScrim: '#17171c66',
  bgPoolLogoPremierLeague: '#3d195b',
  bgCardRaisedStart: '#ffffff',
  bgCardRaisedEnd: '#f4f4f5',
  bgNavActive: '#ededf0',
  borderDefault: '#e4e4e7',
  borderStrong: '#d4d4d8',
  borderOnHeader: '#52525b',
  borderCardRaisedEdge: '#e4e4e7',
  textPrimary: '#17171c',
  textSecondary: '#52525b',
  textOnHeader: '#ffffff',
  textOnPicked: '#ffffff',
  textOnHeaderMuted: '#d4d4d8',
  accentBrand: '#c8ff00',
  accentPicked: '#17171c',
  actionPrimaryBg: '#c8ff00',
  actionPrimaryText: '#17171c',
  actionPrimaryRaisedStart: '#d6ff40',
  actionPrimaryRaisedEnd: '#b4e600',
  actionPrimaryRaisedEdge: '#f4ffd6',
  actionSecondaryBg: '#17171c',
  actionSecondaryText: '#ffffff',
  actionSecondaryRaisedStart: '#26262e',
  actionSecondaryRaisedEnd: '#17171c',
  actionSecondaryRaisedEdge: '#3f3f46',
  focusRing: '#17171c',
  statusDangerText: '#b3261e',
  statusDangerBg: '#fbe0de',
  statusSuccessText: '#2f6b00',
  statusSuccessBg: '#ddf2c4',
  statusWarningText: '#7a4b00',
  statusWarningBg: '#fdebc8',
  checkBadgeBg: '#c8ff00',
  pickBoxBg: '#17171c',
  pickBoxText: '#ffffff',
  pickBoxEdge: '#17171c',
  segmentRaisedStart: '#303038',
  segmentRaisedEnd: '#17171c',
  segmentRaisedEdge: '#52525b',
  choiceSelectedBorder: '#d4d4d8',
  chartBarStrong: '#17171c',
  chartBarMuted: '#a1a1aa',
  chartBarEmpty: '#d4d4d8',
  switchBorder: '#d4d4d8',
  switchOnBorder: '#96bf00',
} as const;

/** Semantic colours in the dark theme. */
export const dark = {
  bgPage: '#141418',
  bgSurface: '#1e1e24',
  bgSunken: '#26262e',
  bgHeaderStart: '#17171c',
  bgHeaderEnd: '#26262e',
  bgTile: '#0f0f12',
  bgYou: '#2b3314',
  bgScrim: '#00000099',
  bgPoolLogoPremierLeague: '#3d195b',
  bgCardRaisedStart: '#26262e',
  bgCardRaisedEnd: '#17171c',
  bgNavActive: '#303038',
  borderDefault: '#303038',
  borderStrong: '#3f3f46',
  borderOnHeader: '#52525b',
  borderCardRaisedEdge: '#3f3f46',
  textPrimary: '#f4f4f5',
  textSecondary: '#a1a1aa',
  textOnHeader: '#ffffff',
  textOnPicked: '#17171c',
  textOnHeaderMuted: '#d4d4d8',
  accentBrand: '#c8ff00',
  accentPicked: '#c8ff00',
  actionPrimaryBg: '#c8ff00',
  actionPrimaryText: '#17171c',
  actionPrimaryRaisedStart: '#d6ff40',
  actionPrimaryRaisedEnd: '#b4e600',
  actionPrimaryRaisedEdge: '#f4ffd6',
  actionSecondaryBg: '#ffffff',
  actionSecondaryText: '#17171c',
  actionSecondaryRaisedStart: '#ffffff',
  actionSecondaryRaisedEnd: '#e4e4e7',
  actionSecondaryRaisedEdge: '#ffffff',
  focusRing: '#c8ff00',
  statusDangerText: '#ff8a80',
  statusDangerBg: '#4a1f1e',
  statusSuccessText: '#9bd66b',
  statusSuccessBg: '#22401a',
  statusWarningText: '#f5c46b',
  statusWarningBg: '#3d2e0f',
  checkBadgeBg: '#c8ff00',
  pickBoxBg: '#3f3f46',
  pickBoxText: '#ffffff',
  pickBoxEdge: '#c8ff00',
  segmentRaisedStart: '#d6ff40',
  segmentRaisedEnd: '#b4e600',
  segmentRaisedEdge: '#f4ffd6',
  choiceSelectedBorder: '#c8ff00',
  chartBarStrong: '#e4e4e7',
  chartBarMuted: '#52525b',
  chartBarEmpty: '#3f3f46',
  switchBorder: '#52525b',
  switchOnBorder: '#96bf00',
} as const;

/** Spacing scale in px. */
export const space = {
  '0': 0,
  '2': 2,
  '4': 4,
  '6': 6,
  '8': 8,
  '10': 10,
  '12': 12,
  '16': 16,
  '20': 20,
  '24': 24,
  '32': 32,
  '40': 40,
  '64': 64,
} as const;

/** Corner radii in px. */
export const radius = {
  xs: 2,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  '2xl': 28,
  full: 999,
} as const;

/** Fixed sizes in px. */
export const size = {
  'icon-sm': 16,
  icon: 20,
  avatar: 32,
  tap: 44,
  'avatar-sm': 24,
  'avatar-lg': 40,
  shirt: 28,
  'check-badge': 16,
  dot: 8,
  input: 320,
} as const;

/** Border widths in px. */
export const borderWidth = {
  thin: 1,
  ring: 2,
  edge: 3,
} as const;

/** Opacities, 0 to 1. */
export const opacity = {
  pressed: 0.85,
  disabled: 0.4,
  'kit-glow': 0.22,
} as const;

/** Font family names (without fallbacks). */
export const fontFamily = {
  display: 'Space Grotesk',
  body: 'Inter',
} as const;

/** Font weights. */
export const fontWeight = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

/** Font sizes in px. */
export const fontSize = {
  '11': 11,
  '12': 12,
  '13': 13,
  '15': 15,
  '16': 16,
  '17': 17,
  '24': 24,
  '28': 28,
  '34': 34,
  '60': 60,
} as const;

/** Text styles; font sizes in px, letter spacing in em. */
export const textStyles = {
  display: {
    fontFamily: 'Space Grotesk',
    fontSizePx: 34,
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacingEm: -0.02,
    textTransform: 'none',
  },
  title: {
    fontFamily: 'Space Grotesk',
    fontSizePx: 24,
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  heading: {
    fontFamily: 'Space Grotesk',
    fontSizePx: 17,
    fontWeight: 700,
    lineHeight: 1.3,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  body: {
    fontFamily: 'Inter',
    fontSizePx: 15,
    fontWeight: 400,
    lineHeight: 1.5,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  bodyStrong: {
    fontFamily: 'Inter',
    fontSizePx: 15,
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  input: {
    fontFamily: 'Inter',
    fontSizePx: 16,
    fontWeight: 400,
    lineHeight: 1.5,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  small: {
    fontFamily: 'Inter',
    fontSizePx: 13,
    fontWeight: 400,
    lineHeight: 1.5,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  caption: {
    fontFamily: 'Inter',
    fontSizePx: 12,
    fontWeight: 500,
    lineHeight: 1.3,
    letterSpacingEm: 0,
    textTransform: 'none',
  },
  overline: {
    fontFamily: 'Inter',
    fontSizePx: 11,
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacingEm: 0.06,
    textTransform: 'uppercase',
  },
} as const;

/** A semantic colour, e.g. `bgPage`. Both themes have the same names. */
export type ColorToken = keyof typeof light;
