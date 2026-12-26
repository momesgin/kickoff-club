import { test } from './fixtures.ts';
import { signIn } from './steps.ts';

// Signed out: this scene signs in itself.
test.use({ storageState: { cookies: [], origins: [] } });

test('sign in: from the landing page to My picks with an emailed code', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  const scene = { page, tap, type, pause, scroll };
  await signIn(scene);
});
