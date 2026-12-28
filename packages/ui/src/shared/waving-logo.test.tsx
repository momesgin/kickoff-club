import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WavingLogo } from './waving-logo.tsx';

let reduce = false;
let show: (onScreen: boolean) => void = () => undefined;
let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  reduce = false;
  frames = [];
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        show = (isIntersecting) => {
          callback([{ isIntersecting }]);
        };
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(100);
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(100);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return {
      canvas: this,
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
    } as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement['getContext']);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const nextFrame = (now: number) => {
  act(() => {
    for (const frame of frames.splice(0)) frame(now);
  });
};

const setup = () => {
  const { container } = render(<WavingLogo src="/logo.png" side="home" start={0} />);
  return {
    still: () => !/hiddenLogo/.test(container.querySelector('img')?.className ?? ''),
    cloth: () => !/hiddenLogo/.test(container.querySelector('canvas')?.className ?? ''),
  };
};

describe('WavingLogo', () => {
  it('swaps the still logo for the waving one once the card is on the screen', () => {
    const logo = setup();
    expect([logo.still(), logo.cloth()]).toEqual([true, false]);
    act(() => {
      show(true);
    });
    nextFrame(1000);
    expect([logo.still(), logo.cloth()]).toEqual([false, true]);
  });

  it('stops drawing when the card leaves the screen', () => {
    setup();
    act(() => {
      show(true);
    });
    nextFrame(1000);
    expect(frames).toHaveLength(1);
    act(() => {
      show(false);
    });
    expect(frames).toHaveLength(0);
  });

  it('keeps the still logo for people who ask for less motion', () => {
    reduce = true;
    const logo = setup();
    act(() => {
      show(true);
    });
    expect(frames).toHaveLength(0);
    expect([logo.still(), logo.cloth()]).toEqual([true, false]);
  });
});
