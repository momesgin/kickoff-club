import { LOGO_PIXELS } from './logo-limits.ts';

/**
 * Draws an uploaded image into a small transparent square, as WebP (PNG where the browser can't
 * make WebP), in the browser (#211). Big photos and SVGs become a few kilobytes of plain pixels,
 * so nothing the admin uploads is stored or served as it came. `contain` keeps the whole image
 * (team logos); `cover` fills the square and cuts off what sticks out (pool logos, like a photo).
 */
export const drawLogo = async (file: Blob, fit: 'contain' | 'cover' = 'contain'): Promise<Blob> => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    const width = image.naturalWidth || LOGO_PIXELS;
    const height = image.naturalHeight || LOGO_PIXELS;
    const scale = (fit === 'cover' ? Math.max : Math.min)(
      LOGO_PIXELS / width,
      LOGO_PIXELS / height,
    );
    const canvas = document.createElement('canvas');
    canvas.width = LOGO_PIXELS;
    canvas.height = LOGO_PIXELS;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    const drawnWidth = width * scale;
    const drawnHeight = height * scale;
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      image,
      (LOGO_PIXELS - drawnWidth) / 2,
      (LOGO_PIXELS - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
    );
    const webp = await toBlob(canvas, 'image/webp');
    return webp?.type === 'image/webp' ? webp : ((await toBlob(canvas, 'image/png')) ?? fail());
  } finally {
    URL.revokeObjectURL(url);
  }
};

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, 0.9);
  });

const fail = (): never => {
  throw new Error('Couldn’t draw the logo');
};
