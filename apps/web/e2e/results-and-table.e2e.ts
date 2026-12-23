import { test } from './fixtures.ts';
import { checkResultsAndTable } from './steps.ts';

test('results and the table: points for each match, matchweek by matchweek, and the table', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  const scene = { page, tap, type, pause, scroll };
  await page.goto('/picks');
  await checkResultsAndTable(scene);
});
