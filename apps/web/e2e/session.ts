import type { App } from './app.ts';
import type { BrowserContext } from '@playwright/test';

export interface Player {
  readonly email: string;
  readonly name: string;
  readonly timeZone: string;
}

/**
 * Signs in with an emailed code, through the same API the sign-in page uses, and does the welcome
 * step on the first visit, which takes the time zone from the browser context. The context keeps
 * the session cookie.
 */
export const signIn = async (context: BrowserContext, app: App, player: Player) => {
  const headers = { origin: app.url };
  const from = app.mark();
  const sent = await context.request.post(`${app.url}/api/auth/email-otp/send-verification-otp`, {
    headers,
    data: { email: player.email, type: 'sign-in' },
  });
  if (!sent.ok()) throw new Error(`Sending the code failed: ${String(sent.status())}`);
  const otp = await app.signInCode(player.email, from);
  const signedIn = await context.request.post(`${app.url}/api/auth/sign-in/email-otp`, {
    headers,
    data: { email: player.email, otp },
  });
  if (!signedIn.ok()) throw new Error(`Signing in failed: ${String(signedIn.status())}`);

  // The welcome page shows its form on the first visit and sends you on after that. The redirect
  // can come after the page loads, so wait for one or the other.
  const page = await context.newPage();
  await page.goto(`${app.url}/welcome`);
  const name = page.getByLabel('Your name');
  const left = (at: URL) => at.pathname !== '/welcome';
  const first = await Promise.race([
    name.waitFor().then(
      () => 'form',
      () => 'none',
    ),
    page.waitForURL(left).then(
      () => 'away',
      () => 'none',
    ),
  ]);
  if (first === 'none') throw new Error('The welcome page neither showed its form nor moved on.');
  if (first === 'form') {
    await name.fill(player.name);
    // The browser fills in the time zone once the page's scripts run.
    await page.locator('[name="timeZone"]:not([value=""])').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(left);
  }
  await page.close();
};
