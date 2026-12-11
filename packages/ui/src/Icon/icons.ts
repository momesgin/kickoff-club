// Path data exported from the Penpot library (page "01 Icons"), normalised to a 20 × 20 viewBox.
// To add an icon: draw it in Penpot on the 20 × 20 grid with a 1.75 stroke, export it as SVG,
// and copy its path here.

interface IconShape {
  /** Outline icons use the stroke; the few solid ones (dots) use the fill. */
  kind: 'stroke' | 'fill';
  d: string;
}

export const icons = {
  'arrow-right': { kind: 'stroke', d: 'M4 10L16 10M11 5L16 10L11 15' },
  check: { kind: 'stroke', d: 'M4.5 10.5L8 14L15.5 6.5' },
  'chevron-down': { kind: 'stroke', d: 'M5 7.5L10 12.5L15 7.5' },
  'chevron-left': { kind: 'stroke', d: 'M12.5 5L7.5 10L12.5 15' },
  'chevron-right': { kind: 'stroke', d: 'M7.5 5L12.5 10L7.5 15' },
  clock: {
    kind: 'stroke',
    d: 'M17 10C17 13.87 13.87 17 10 17C6.13 17 3 13.87 3 10C3 6.13 6.13 3 10 3C13.87 3 17 6.13 17 10M10 6.5L10 10L12.5 11.5',
  },
  close: { kind: 'stroke', d: 'M5 5L15 15M15 5L5 15' },
  file: {
    kind: 'stroke',
    d: 'M11.5 2.5L6 2.5C5.17 2.5 4.5 3.17 4.5 4L4.5 16C4.5 16.83 5.17 17.5 6 17.5L14 17.5C14.83 17.5 15.5 16.83 15.5 16L15.5 6.5L11.5 2.5M11.5 2.5L11.5 6.5L15.5 6.5',
  },
  info: {
    kind: 'stroke',
    d: 'M17 10C17 13.87 13.87 17 10 17C6.13 17 3 13.87 3 10C3 6.13 6.13 3 10 3C13.87 3 17 6.13 17 10M10 9L10 13.5M10 6.5L10 6.6',
  },
  lock: {
    kind: 'stroke',
    d: 'M5.5 9L14.5 9C15.33 9 16 9.67 16 10.5L16 15.5C16 16.33 15.33 17 14.5 17L5.5 17C4.67 17 4 16.33 4 15.5L4 10.5C4 9.67 4.67 9 5.5 9M7 9L7 6.5C7 4.84 8.34 3.5 10 3.5C11.66 3.5 13 4.84 13 6.5L13 9',
  },
  // A cog, so the admin tab doesn't read as a filter (#143).
  manage: {
    kind: 'stroke',
    d: 'M8.26 4.36L8.49 2.55L11.51 2.55L11.74 4.36L12.75 4.78L14.2 3.67L16.33 5.8L15.22 7.25L15.64 8.26L17.45 8.49L17.45 11.51L15.64 11.74L15.22 12.75L16.33 14.2L14.2 16.33L12.75 15.22L11.74 15.64L11.51 17.45L8.49 17.45L8.26 15.64L7.25 15.22L5.8 16.33L3.67 14.2L4.78 12.75L4.36 11.74L2.55 11.51L2.55 8.49L4.36 8.26L4.78 7.25L3.67 5.8L5.8 3.67L7.25 4.78ZM12.4 10A2.4 2.4 0 1 1 7.6 10A2.4 2.4 0 1 1 12.4 10Z',
  },
  'more-vertical': {
    kind: 'fill',
    d: 'M10 3.7a0.8 0.8 0 1 0 0 1.6a0.8 0.8 0 1 0 0-1.6ZM10 9.2a0.8 0.8 0 1 0 0 1.6a0.8 0.8 0 1 0 0-1.6ZM10 14.7a0.8 0.8 0 1 0 0 1.6a0.8 0.8 0 1 0 0-1.6Z',
  },
  picks: {
    kind: 'stroke',
    d: 'M5 3.5L15 3.5C15.83 3.5 16.5 4.17 16.5 5L16.5 15C16.5 15.83 15.83 16.5 15 16.5L5 16.5C4.17 16.5 3.5 15.83 3.5 15L3.5 5C3.5 4.17 4.17 3.5 5 3.5M7 10L9 12L13 8',
  },
  plus: { kind: 'stroke', d: 'M10 4L10 16M4 10L16 10' },
  results: { kind: 'stroke', d: 'M4.5 16L4.5 10M10 16L10 4M15.5 16L15.5 8' },
  table: {
    kind: 'stroke',
    d: 'M8 5.5L16 5.5M8 10L16 10M8 14.5L16 14.5M4.25 5a0.5 0.5 0 1 0 0 1a0.5 0.5 0 1 0 0-1ZM4.25 9.5a0.5 0.5 0 1 0 0 1a0.5 0.5 0 1 0 0-1ZM4.25 14a0.5 0.5 0 1 0 0 1a0.5 0.5 0 1 0 0-1Z',
  },
} as const satisfies Record<string, IconShape>;

export type IconName = keyof typeof icons;

export const iconNames = Object.keys(icons) as IconName[];
