import { describe, expect, it } from 'vitest';

import { isInstalled } from './installed.ts';

const fakeWindow = (standaloneMode: boolean, navigator: object = {}) => ({
  matchMedia: (query: string) => ({
    matches: standaloneMode && query === '(display-mode: standalone)',
  }),
  navigator,
});

describe('isInstalled', () => {
  it('is false in a browser tab', () => {
    expect(isInstalled(fakeWindow(false))).toBe(false);
  });

  it('is true when the display mode is standalone', () => {
    expect(isInstalled(fakeWindow(true))).toBe(true);
  });

  it('is true for an app added to the home screen on older iOS', () => {
    expect(isInstalled(fakeWindow(false, { standalone: true }))).toBe(true);
  });

  it('is false when iOS says it is not standalone', () => {
    expect(isInstalled(fakeWindow(false, { standalone: false }))).toBe(false);
  });
});
