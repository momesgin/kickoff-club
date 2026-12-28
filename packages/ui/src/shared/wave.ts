/** Which side of the card a logo is on. The flag is held at that outer edge. */
export type WaveSide = 'home' | 'away';

/** The canvas is this much bigger than the logo, so the cloth has room to move up and down. */
export const WAVE_ROOM = 1.12;

/** Thin upright strips the logo is cut into. Enough that the folds look smooth, not stepped. */
const STRIPS = 38;
/** How far the free end moves up and down, as a part of the logo's size. */
const HEIGHT = 0.03;
/** How many folds fit across the logo. */
const FOLDS = 2;
/** Seconds for one fold to pass. */
const PERIOD = 3.6;
/** The held edge moves this much of what the free end does. */
const HELD = 0.4;
/** The darkest part of a fold keeps this much of the logo. */
const FOLD_SHADE = 0.24;

const TURN = Math.PI * 2;

/**
 * The cloth at one point: how far it is moved, how steeply it leans, and how much light it
 * catches. `along` is 0 at the held edge and 1 at the free end; `offset` and `slope` are for a
 * logo of size 1.
 */
export function waveAt(
  along: number,
  seconds: number,
): { offset: number; slope: number; light: number } {
  const phase = TURN * (seconds / PERIOD - along * FOLDS);
  const height = HEIGHT * (HELD + (1 - HELD) * along);
  return {
    offset: height * Math.sin(phase),
    slope: -height * TURN * FOLDS * Math.cos(phase),
    light: FOLD_SHADE + ((1 - FOLD_SHADE) * (1 + Math.cos(phase))) / 2,
  };
}

/** Draws one frame of a logo waving like a flag, filling the (square) canvas. */
export function drawWave(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  side: WaveSide,
  seconds: number,
): void {
  const { width: canvas } = ctx.canvas;
  const size = canvas / WAVE_ROOM;
  // Fit the whole logo in the square, like `object-fit: contain`.
  const natural = { width: image.naturalWidth || 1, height: image.naturalHeight || 1 };
  const fit = size / Math.max(natural.width, natural.height);
  const width = natural.width * fit;
  const height = natural.height * fit;
  const strip = width / STRIPS;
  const direction = side === 'home' ? 1 : -1;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas, canvas);
  for (let i = 0; i < STRIPS; i += 1) {
    const x = (i + 0.5) * strip - width / 2;
    const { offset, slope } = waveAt(0.5 + (direction * x) / size, seconds);
    ctx.setTransform(1, slope * direction, 0, 1, canvas / 2 + x, canvas / 2 + offset * size);
    // Half a pixel wider than the strip, so no gap shows between two strips.
    ctx.drawImage(
      image,
      (i * natural.width) / STRIPS,
      0,
      natural.width / STRIPS,
      natural.height,
      -strip / 2,
      -height / 2,
      strip + 0.5,
      height,
    );
  }

  // Light and shade on the folds, in one pass over the logo only.
  ctx.setTransform(1, 0, 0, 1, canvas / 2, canvas / 2);
  const held = (-direction * size) / 2;
  const shade = ctx.createLinearGradient(held, 0, -held, 0);
  const stops = FOLDS * 12;
  for (let i = 0; i <= stops; i += 1) {
    const { light } = waveAt(i / stops, seconds);
    shade.addColorStop(i / stops, `rgb(0 0 0 / ${light.toFixed(3)})`);
  }
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = shade;
  ctx.fillRect(-canvas / 2, -canvas / 2, canvas, canvas);
}
