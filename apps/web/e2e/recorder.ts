import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import type { Page } from '@playwright/test';

const FPS = 30;

/** Turns the JPEG pictures into an MP4 that LinkedIn, GitHub and every browser can play. */
const encoderArgs = (path: string) => [
  ...['-y', '-loglevel', 'error'],
  ...['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-'],
  // JPEG colours to the ones video players expect, or the video looks washed out.
  '-vf',
  'scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  ...['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'],
  ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart'],
  path,
];

/** Fails early, with what to do, when ffmpeg isn't installed. */
export const checkFfmpeg = async () => {
  const child = spawn('ffmpeg', ['-version'], { stdio: 'ignore' });
  await new Promise<void>((resolve, reject) => {
    child.once('error', () => {
      reject(new Error('The videos need ffmpeg. On a Mac: brew install ffmpeg'));
    });
    child.once('exit', () => {
      resolve();
    });
  });
};

export interface Recorder {
  /** 1 plays as it happens, 3 plays three times as fast, 0 leaves what happens out. */
  setSpeed(speed: number): void;
  /** Stops recording and writes the video. Returns its length in seconds. */
  save(path: string): Promise<number>;
}

/**
 * Records the page as sharp pictures and keeps the video's own clock, so a scene can leave out a
 * page load or speed up a wait. Playwright's built-in video can do neither, and saves WebM or AV1,
 * which LinkedIn doesn't take.
 */
export const startRecording = async (page: Page): Promise<Recorder> => {
  const size = page.viewportSize();
  if (!size) throw new Error('The page has no set size to record.');
  const folder = await mkdtemp(join(tmpdir(), 'kickoff-video-'));
  /** Each picture that shows in the video, and for how many of its frames. */
  const shown: { file: string; frames: number }[] = [];
  const writes: Promise<void>[] = [];
  let latest: Buffer | undefined;
  let latestShown = false;
  let speed = 1;
  let clock = 0;
  let frames = 0;
  let at = performance.now();

  /** Moves the video's clock to now, showing the latest picture until then. */
  const advance = () => {
    const now = performance.now();
    if (latest && speed > 0) clock += (now - at) / 1000 / speed;
    at = now;
    const due = Math.floor(clock * FPS) - frames;
    if (!latest || due <= 0) return;
    frames += due;
    const last = shown.at(-1);
    if (latestShown && last) {
      last.frames += due;
      return;
    }
    const file = join(folder, `${String(shown.length)}.jpg`);
    writes.push(writeFile(file, latest));
    shown.push({ file, frames: due });
    latestShown = true;
  };

  await page.screencast.start({
    size,
    quality: 95,
    onFrame: ({ data }) => {
      advance();
      latest = data;
      latestShown = false;
    },
  });

  return {
    setSpeed: (next) => {
      advance();
      speed = next;
    },
    save: async (path) => {
      advance();
      await page.screencast.stop();
      try {
        await Promise.all(writes);
        await mkdir(dirname(path), { recursive: true });
        const encoder = spawn('ffmpeg', encoderArgs(path), {
          stdio: ['pipe', 'inherit', 'inherit'],
        });
        const done = once(encoder, 'exit');
        for (const { file, frames: count } of shown) {
          const picture = await readFile(file);
          for (let frame = 0; frame < count; frame += 1) {
            if (!encoder.stdin.write(picture)) await once(encoder.stdin, 'drain');
          }
        }
        encoder.stdin.end();
        const [code] = (await done) as [number | null];
        if (code !== 0) throw new Error(`ffmpeg stopped with ${String(code)}.`);
        return frames / FPS;
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
  };
};
