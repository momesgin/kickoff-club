// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { iosInstallSteps } from './ios-steps.ts';

const iphone = (browser: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${browser}`;

describe('iosInstallSteps', () => {
  it('sends Safari 26 through the ••• button', () => {
    expect(iosInstallSteps(iphone('Version/26.0 Mobile/15E148 Safari/604.1'), 5)).toBe(
      'more-then-share',
    );
  });

  it('sends Safari 18 straight to Share', () => {
    expect(iosInstallSteps(iphone('Version/18.6 Mobile/15E148 Safari/604.1'), 5)).toBe('share');
  });

  it('knows iPad Safari, which says it is a Mac', () => {
    const ipad =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
    expect(iosInstallSteps(ipad, 5)).toBe('more-then-share');
    // A real Mac has no touch points.
    expect(iosInstallSteps(ipad, 0)).toBeNull();
  });

  it('skips other iOS browsers and in-app browsers', () => {
    expect(iosInstallSteps(iphone('CriOS/131.0 Mobile/15E148 Safari/604.1'), 5)).toBeNull();
    expect(iosInstallSteps(iphone('Mobile/15E148 Instagram 360.0'), 5)).toBeNull();
  });

  it('skips Android and desktop', () => {
    expect(
      iosInstallSteps(
        'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
        5,
      ),
    ).toBeNull();
  });
});
