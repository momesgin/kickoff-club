// The timer for deadline reminders: a Cloudflare Worker that calls the app every hour, because
// GitHub starts scheduled workflows hours late. To set it up, see "Deadline reminders" in
// docs/deployment.md. Paste this file into the Worker as it is.

const APP_URL = 'https://kickoffclub.momesgin.com';

export default {
  async scheduled(_event, env) {
    const response = await fetch(`${APP_URL}/api/jobs/reminders`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.REMINDERS_SECRET}` },
      // A redirect means APP_URL is an old address. Following it would hide that.
      redirect: 'manual',
      signal: AbortSignal.timeout(60_000),
    });
    const answer = await response.text();
    if (response.status === 404) {
      throw new Error('The app answered 404: REMINDERS_SECRET is not the same as in Vercel.');
    }
    if (response.status !== 200) {
      throw new Error(`The app answered ${response.status}: ${answer.slice(0, 200)}`);
    }
    console.log(`Reminders: ${answer}`);
  },
};
