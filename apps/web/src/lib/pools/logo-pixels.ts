import type { LogoBox } from '@kickoff/import';

/** Pixels as a canvas gives them: RGBA, four bytes a pixel, row by row. */
export interface Pixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** How far past the reader's box to cut, as a share of its size: its boxes can be a bit tight. */
const PAD = 0.08;

/**
 * A logo's box (thousandths of the image) in the image's pixels, with a margin, inside the
 * image (#212).
 */
export const boxToRect = (box: LogoBox, width: number, height: number): Rect => {
  const left = (box.left / 1000) * width;
  const top = (box.top / 1000) * height;
  const right = (box.right / 1000) * width;
  const bottom = (box.bottom / 1000) * height;
  const padX = (right - left) * PAD;
  const padY = (bottom - top) * PAD;
  const x = Math.max(0, Math.floor(left - padX));
  const y = Math.max(0, Math.floor(top - padY));
  return {
    x,
    y,
    width: Math.max(1, Math.min(width, Math.ceil(right + padX)) - x),
    height: Math.max(1, Math.min(height, Math.ceil(bottom + padY)) - y),
  };
};

/** Colours closer than this (in RGB distance) count as the same background. */
const TOLERANCE = 48;
/** The background must cover this share of the cut-out's edge to be taken away. */
const PLAIN_EDGE = 0.8;

const distance = (data: Uint8ClampedArray, i: number, r: number, g: number, b: number) =>
  Math.hypot((data[i] ?? 0) - r, (data[i + 1] ?? 0) - g, (data[i + 2] ?? 0) - b);

const edgeIndexes = (width: number, height: number): number[] => {
  const out: number[] = [];
  for (let x = 0; x < width; x += 1) out.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y += 1) out.push(y * width, y * width + width - 1);
  return out;
};

/** A part touching the edge and smaller than this share of the rest is a neighbour's scrap. */
const SCRAP = 0.15;

/**
 * Takes away small pieces cut off at the edge, like the top of a team name printed under the
 * badge or a corner of the next logo, so they don't make the logo look smaller.
 */
const dropEdgeScraps = ({ data, width, height }: Pixels) => {
  const part = new Int32Array(width * height).fill(-1);
  const parts: { pixels: number[]; edge: boolean }[] = [];
  for (let start = 0; start < width * height; start += 1) {
    if (part[start] !== -1 || (data[start * 4 + 3] ?? 0) === 0) continue;
    const found = { pixels: [] as number[], edge: false };
    const stack = [start];
    part[start] = parts.length;
    while (stack.length > 0) {
      const p = stack.pop() ?? 0;
      found.pixels.push(p);
      const x = p % width;
      const y = Math.floor(p / width);
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) found.edge = true;
      const next = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
      for (const q of next) {
        if (q < 0 || q >= width * height || part[q] !== -1) continue;
        if ((data[q * 4 + 3] ?? 0) === 0) continue;
        part[q] = parts.length;
        stack.push(q);
      }
    }
    parts.push(found);
  }
  const total = parts.reduce((sum, found) => sum + found.pixels.length, 0);
  for (const found of parts) {
    if (!found.edge || found.pixels.length >= total * SCRAP) continue;
    for (const p of found.pixels) data[p * 4 + 3] = 0;
  }
};

/**
 * Makes a cut-out's plain background see-through and returns the part that has the logo, so it
 * sits on the page like an uploaded file would (#212). The background is the colour most of the
 * cut-out's edge shares, taken away where it touches the edge (a flood fill), so the same colour
 * inside the badge stays. Small scraps cut off at the edge go too. A busy background (a photo) is left as it is, uncropped. Changes
 * `pixels.data` in place.
 */
export const clearBackground = (pixels: Pixels): Rect => {
  const { data, width, height } = pixels;
  const whole = { x: 0, y: 0, width, height };
  const edge = edgeIndexes(width, height);
  // The edge's middle colour, channel by channel: robust to a logo touching one side.
  const channel = (offset: number) => {
    const values = edge.map((p) => data[p * 4 + offset] ?? 0).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)] ?? 0;
  };
  const [r, g, b] = [channel(0), channel(1), channel(2)];
  const plain = edge.filter((p) => {
    const i = p * 4;
    return (data[i + 3] ?? 0) === 0 || distance(data, i, r, g, b) < TOLERANCE;
  }).length;
  if (plain / edge.length < PLAIN_EDGE) return whole;

  const seen = new Uint8Array(width * height);
  const stack = [...edge];
  while (stack.length > 0) {
    const p = stack.pop() ?? 0;
    if (seen[p]) continue;
    seen[p] = 1;
    const i = p * 4;
    if ((data[i + 3] ?? 0) !== 0 && distance(data, i, r, g, b) >= TOLERANCE) continue;
    data[i + 3] = 0;
    const x = p % width;
    if (x > 0) stack.push(p - 1);
    if (x < width - 1) stack.push(p + 1);
    if (p >= width) stack.push(p - width);
    if (p < width * (height - 1)) stack.push(p + width);
  }

  dropEdgeScraps(pixels);

  let [minX, minY, maxX, maxY] = [width, height, -1, -1];
  for (let p = 0; p < width * height; p += 1) {
    if ((data[p * 4 + 3] ?? 0) === 0) continue;
    const x = p % width;
    const y = Math.floor(p / width);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  if (maxX < 0) return whole;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
};

/** The longest side and most pixels an image is sent to the reader at: what it reads at. */
const SEND_LONG_SIDE = 1568;
const SEND_PIXELS = 1_150_000;

/** The size to send an image at, never bigger than it is. */
export const sendSize = (width: number, height: number): { width: number; height: number } => {
  const scale = Math.min(
    1,
    SEND_LONG_SIDE / Math.max(width, height),
    Math.sqrt(SEND_PIXELS / (width * height)),
  );
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};
