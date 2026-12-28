'use client';

import { useEffect, useRef, useState } from 'react';

import raised from './raised-card.module.css';
import { WAVE_ROOM, drawWave, flattenLogo } from './wave.ts';

import type { WaveSide } from './wave.ts';

/** About 30 frames a second: smooth enough for slow cloth, and half the work on a phone. */
const FRAME_MS = 32;

export interface WavingLogoProps {
  /** The logo's address. */
  src: string;
  side: WaveSide;
  /** Where in the motion to start, in seconds, so that logos don't wave in step. */
  start: number;
}

/**
 * A live card's big faded logo, waving slowly like a flag held at the card's outer edge. The
 * still logo shows until the first frame is drawn, and stays for people who ask for less motion.
 * Nothing is drawn while the card is off the screen.
 */
export function WavingLogo({ src, side, start }: WavingLogoProps) {
  const stillRef = useRef<HTMLImageElement>(null);
  const clothRef = useRef<HTMLCanvasElement>(null);
  const [waving, setWaving] = useState(false);

  useEffect(() => {
    const image = stillRef.current;
    const canvas = clothRef.current;
    if (!image || !canvas) return;
    // A browser too old for these, and the test DOM, keep the still logo.
    if (typeof window.matchMedia !== 'function') return;
    if (typeof window.IntersectionObserver !== 'function') return;
    const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    let onScreen = false;
    let ctx: CanvasRenderingContext2D | null = null;
    let logo: HTMLCanvasElement | null = null;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!ctx || !logo || now - last < FRAME_MS) return;
      last = now;
      drawWave(ctx, logo, side, start + now / 1000);
      setWaving(true);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (lessMotion.matches) {
        setWaving(false);
        return;
      }
      if (!onScreen || !image.complete || image.naturalWidth === 0) return;
      if (!ctx) {
        ctx = canvas.getContext('2d');
        const pixels = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio));
        canvas.width = pixels;
        canvas.height = pixels;
        logo = flattenLogo(image, Math.round(pixels / WAVE_ROOM));
      }
      frame = requestAnimationFrame(draw);
    };

    const observer = new IntersectionObserver((entries) => {
      onScreen = entries.at(-1)?.isIntersecting ?? false;
      update();
    });
    observer.observe(canvas);
    image.addEventListener('load', update);
    lessMotion.addEventListener('change', update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      image.removeEventListener('load', update);
      lessMotion.removeEventListener('change', update);
    };
  }, [src, side, start]);

  return (
    <>
      <img
        ref={stillRef}
        className={[raised.kitLogoImage, waving && raised.hiddenLogo].filter(Boolean).join(' ')}
        src={src}
        alt=""
        decoding="async"
        draggable={false}
      />
      <canvas
        ref={clothRef}
        className={[raised.kitLogoImage, raised.kitLogoWave, !waving && raised.hiddenLogo]
          .filter(Boolean)
          .join(' ')}
      />
    </>
  );
}
