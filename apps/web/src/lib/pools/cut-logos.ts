import { drawLogo } from './draw-logo.ts';
import { boxToRect, clearBackground, sendSize } from './logo-pixels.ts';

import type { LogoBox } from '@kickoff/import';

const load = async (file: Blob) => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error('Couldn’t read the image');
  } finally {
    URL.revokeObjectURL(url);
  }
};

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas');
  return { canvas, context };
};

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Couldn’t encode the image'));
      },
      type,
      quality,
    );
  });

/**
 * The image to send to the reader (#212): a JPEG at the size it reads at, on white where the
 * original is see-through. Any image the browser can open works, and the upload stays small.
 */
export const imageToSend = async (file: Blob): Promise<Blob> => {
  const image = await load(file);
  const size = sendSize(image.naturalWidth, image.naturalHeight);
  const { canvas, context } = canvasOf(size.width, size.height);
  context.fillStyle = 'white';
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, size.width, size.height);
  return toBlob(canvas, 'image/jpeg', 0.9);
};

/**
 * Cuts each logo out of the original image at full size, takes its plain background away, and
 * draws it small like any uploaded logo. A logo that fails is null, so the rest still go on.
 */
export const cutLogos = async (file: Blob, boxes: readonly LogoBox[]): Promise<(Blob | null)[]> => {
  const image = await load(file);
  const { naturalWidth: width, naturalHeight: height } = image;
  return Promise.all(
    boxes.map(async (box) => {
      try {
        const rect = boxToRect(box, width, height);
        const cut = canvasOf(rect.width, rect.height);
        cut.context.drawImage(
          image,
          rect.x,
          rect.y,
          rect.width,
          rect.height,
          0,
          0,
          rect.width,
          rect.height,
        );
        const pixels = cut.context.getImageData(0, 0, rect.width, rect.height);
        const keep = clearBackground(pixels);
        cut.context.putImageData(pixels, 0, 0);
        const logo = canvasOf(keep.width, keep.height);
        logo.context.drawImage(
          cut.canvas,
          keep.x,
          keep.y,
          keep.width,
          keep.height,
          0,
          0,
          keep.width,
          keep.height,
        );
        return await drawLogo(await toBlob(logo.canvas, 'image/png'));
      } catch {
        return null;
      }
    }),
  );
};
