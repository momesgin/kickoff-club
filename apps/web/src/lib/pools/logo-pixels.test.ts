// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { boxToRect, clearBackground, sendSize } from './logo-pixels.ts';

type Rgb = readonly [number, number, number];

/** A width × height image of one colour, with a square of another drawn on it. */
const image = (
  width: number,
  height: number,
  background: Rgb,
  square?: { at: [number, number, number, number]; colour: Rgb },
) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inside =
        square &&
        x >= square.at[0] &&
        y >= square.at[1] &&
        x < square.at[0] + square.at[2] &&
        y < square.at[1] + square.at[3];
      const [r, g, b] = inside ? square.colour : background;
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
};
const alphaAt = (pixels: ReturnType<typeof image>, x: number, y: number) =>
  pixels.data[(y * pixels.width + x) * 4 + 3];

describe('boxToRect', () => {
  it('turns thousandths into pixels, with a margin, inside the image', () => {
    expect(boxToRect({ left: 100, top: 200, right: 300, bottom: 400 }, 1000, 500)).toEqual({
      x: 84,
      y: 92,
      width: 232,
      height: 116,
    });
    expect(boxToRect({ left: 0, top: 0, right: 1000, bottom: 1000 }, 200, 100)).toEqual({
      x: 0,
      y: 0,
      width: 200,
      height: 100,
    });
  });
});

describe('clearBackground', () => {
  it('takes a plain background away and keeps just the logo', () => {
    const pixels = image(20, 20, [255, 255, 255], { at: [5, 6, 8, 7], colour: [200, 0, 0] });
    expect(clearBackground(pixels)).toEqual({ x: 5, y: 6, width: 8, height: 7 });
    expect(alphaAt(pixels, 0, 0)).toBe(0);
    expect(alphaAt(pixels, 8, 8)).toBe(255);
  });

  it('keeps the background colour inside the badge', () => {
    // A red ring around a white middle on white: only the outside goes.
    const pixels = image(20, 20, [255, 255, 255], { at: [4, 4, 12, 12], colour: [200, 0, 0] });
    for (let y = 8; y < 12; y += 1)
      for (let x = 8; x < 12; x += 1) pixels.data.set([255, 255, 255, 255], (y * 20 + x) * 4);
    clearBackground(pixels);
    expect(alphaAt(pixels, 10, 10)).toBe(255);
  });

  it('drops a scrap of text cut off at the edge', () => {
    const pixels = image(30, 30, [255, 255, 255], { at: [5, 5, 18, 18], colour: [200, 0, 0] });
    // The top of a name printed under the badge, cut by the bottom edge.
    for (let x = 10; x < 18; x += 1)
      for (const y of [28, 29]) pixels.data.set([20, 20, 20, 255], (y * 30 + x) * 4);
    expect(clearBackground(pixels)).toEqual({ x: 5, y: 5, width: 18, height: 18 });
    expect(alphaAt(pixels, 12, 29)).toBe(0);
  });

  it('leaves a busy background alone', () => {
    const pixels = image(10, 10, [0, 0, 0]);
    for (let p = 0; p < 100; p += 1)
      pixels.data.set([(p * 97) % 256, (p * 53) % 256, (p * 31) % 256, 255], p * 4);
    expect(clearBackground(pixels)).toEqual({ x: 0, y: 0, width: 10, height: 10 });
    expect(alphaAt(pixels, 0, 0)).toBe(255);
  });

  it('keeps everything when the cut-out is all background', () => {
    const pixels = image(6, 6, [30, 30, 30]);
    expect(clearBackground(pixels)).toEqual({ x: 0, y: 0, width: 6, height: 6 });
  });
});

describe('sendSize', () => {
  it('shrinks big images to what the reader reads at, and never grows small ones', () => {
    expect(sendSize(4000, 2000)).toEqual({ width: 1517, height: 758 });
    expect(sendSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
