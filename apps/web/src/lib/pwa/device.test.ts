// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { isPhoneOrTablet } from './device.ts';

const PIXEL =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const ANDROID_TABLET =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CHROMEBOOK =
  'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

describe('isPhoneOrTablet', () => {
  it('says yes for Android phones and tablets', () => {
    expect(isPhoneOrTablet(PIXEL, true)).toBe(true);
    expect(isPhoneOrTablet(ANDROID_TABLET, false)).toBe(true);
    expect(isPhoneOrTablet(PIXEL)).toBe(true);
  });

  it('says no for desktop browsers and Chromebooks', () => {
    expect(isPhoneOrTablet(WINDOWS, false)).toBe(false);
    expect(isPhoneOrTablet(MAC)).toBe(false);
    expect(isPhoneOrTablet(CHROMEBOOK, false)).toBe(false);
    expect(isPhoneOrTablet(`${CHROMEBOOK} Android`, true)).toBe(false);
  });
});
