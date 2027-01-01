// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { POST } from './route.ts';

const secrets = vi.hoisted((): { JOBS_SECRET: string; REMINDERS_SECRET: string | undefined } => ({
  JOBS_SECRET: 'j'.repeat(40),
  REMINDERS_SECRET: 'r'.repeat(40),
}));
vi.mock('../../../../env.ts', () => ({
  env: () => ({ ...secrets, appUrl: 'https://kickoff.test' }),
}));
vi.mock('../../../../lib/db.ts', () => ({ database: () => ({ db: {} }) }));
vi.mock('../../../../lib/email.ts', () => ({ emailSender: () => ({}) }));
vi.mock('../../../../lib/reminders/send.ts', () => ({
  sendDeadlineReminders: () => Promise.resolve({ sent: 0, failed: 0 }),
}));

const call = async (secret: string) => {
  const response = await POST(
    new Request('https://kickoff.test/api/jobs/reminders', {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
    }),
  );
  return response.status;
};

describe('POST /api/jobs/reminders', () => {
  it('opens to the GitHub workflow’s secret and to the timer’s own', async () => {
    expect(await call('j'.repeat(40))).toBe(200);
    expect(await call('r'.repeat(40))).toBe(200);
  });

  it('answers 404 to any other secret', async () => {
    expect(await call('x'.repeat(40))).toBe(404);
  });

  it('still takes the workflow’s secret when the timer has none', async () => {
    secrets.REMINDERS_SECRET = undefined;
    expect(await call('j'.repeat(40))).toBe(200);
    expect(await call('r'.repeat(40))).toBe(404);
  });
});
