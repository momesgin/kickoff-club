import { expect, test } from './fixtures.ts';
import { player } from './player.ts';
import { appLogMark, signInCodeFromLog } from './sign-in-codes.ts';

// Signed out: this scene signs in itself.
test.use({ storageState: { cookies: [], origins: [] } });

test('sign in: from the landing page to My picks with an emailed code', async ({
  page,
  tap,
  type,
  pause,
}) => {
  await page.goto('/');
  const continueWithEmail = page.getByRole('link', { name: 'Continue with email' });
  await continueWithEmail.waitFor();
  await pause(2000);

  await tap(continueWithEmail);
  await type(page.getByLabel('Email'), player.email);
  const from = appLogMark();
  await tap(page.getByRole('button', { name: 'Send my code' }));

  await page.waitForURL((at) => at.pathname === '/sign-in/code');
  const code = await signInCodeFromLog(player.email, from);
  await pause(800);
  await type(page.getByLabel('6-digit code'), code);
  await tap(page.getByRole('button', { name: 'Sign in' }));

  await page.waitForURL((at) => at.pathname === '/picks');
  await expect(page.getByText(/ saved$/u)).toBeVisible();
  await pause(2500);
});
