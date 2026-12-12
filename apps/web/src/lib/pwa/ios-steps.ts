/**
 * How to add the site to the home screen on an iPhone or iPad, where browsers have no install
 * button (#145).
 * - `share`: Safari 18 and older show Share on the toolbar.
 * - `more-then-share`: Safari 26's default layout hides Share inside the ••• button.
 */
export type IosInstallSteps = 'share' | 'more-then-share';

// Chrome, Firefox, Edge, Opera and the Google app on iOS name themselves; Safari doesn't.
const OTHER_IOS_BROWSERS = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//;

/**
 * The steps for this browser, or null when it isn't Safari on iOS. In-app browsers (Instagram,
 * WhatsApp) have no `Version/` in their user agent and can't add to the home screen, so they get
 * null too.
 */
export const iosInstallSteps = (
  userAgent: string,
  maxTouchPoints: number,
): IosInstallSteps | null => {
  // iPadOS Safari says "Macintosh" by default; touch points give it away.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
  if (!ios || OTHER_IOS_BROWSERS.test(userAgent)) return null;
  const version = /Version\/(\d+)/.exec(userAgent)?.[1];
  if (version === undefined) return null;
  return Number(version) >= 26 ? 'more-then-share' : 'share';
};
