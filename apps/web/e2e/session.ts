import type { App } from './app.ts';
import type { BrowserContext } from 'playwright';

export interface Player {
  readonly email: string;
  readonly name: string;
  readonly timeZone: string;
}

/**
 * Signs in with an emailed code, through the same API the sign-in page uses, and does the welcome
 * step on the first visit. The browser context keeps the session cookie.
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

  const page = await context.newPage();
  await page.goto(`${app.url}/picks`);
  if (new URL(page.url()).pathname === '/welcome') {
    await page.getByLabel('Your name').fill(player.name);
    await page.getByLabel('Time zone').selectOption(player.timeZone);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL((at) => at.pathname !== '/welcome');
  }
  await page.close();
};
