// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { parseEnv } from './env.ts';

const base = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgres://kickoff:kickoff@localhost:5432/kickoff',
  BETTER_AUTH_SECRET: 's'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
};

describe('parseEnv', () => {
  it('accepts a minimal development setup, with no Google or email provider', () => {
    const env = parseEnv(base);
    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.EMAIL_FROM).toContain('Kickoff Club');
  });

  it('treats blank optional values as missing', () => {
    expect(
      parseEnv({ ...base, GOOGLE_CLIENT_ID: ' ', GOOGLE_CLIENT_SECRET: '' }).GOOGLE_CLIENT_ID,
    ).toBeUndefined();
  });

  it('rejects a short secret', () => {
    expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: 'short' })).toThrow(/BETTER_AUTH_SECRET/);
  });

  it('rejects half a Google setup', () => {
    expect(() => parseEnv({ ...base, GOOGLE_CLIENT_ID: 'id' })).toThrow(/both GOOGLE_CLIENT_ID/);
  });

  it('requires a real email provider in production', () => {
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(/RESEND_API_KEY/);
    expect(
      parseEnv({ ...base, NODE_ENV: 'production', RESEND_API_KEY: 're_x' }).RESEND_API_KEY,
    ).toBe('re_x');
  });

  it('lists every problem and never prints a value', () => {
    const secret = 'postgres://user:hunter2@db';
    const run = () => parseEnv({ DATABASE_URL: `${secret} bad`, BETTER_AUTH_SECRET: 'hunter2' });
    expect(run).toThrow(/DATABASE_URL[\s\S]*BETTER_AUTH_SECRET[\s\S]*BETTER_AUTH_URL/);
    expect(run).not.toThrow(/hunter2/);
  });
});
