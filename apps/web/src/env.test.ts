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

  it('takes the legal owner as a pair, or not at all (#717)', () => {
    const owner = { LEGAL_OWNER_NAME: 'Jordan Example', LEGAL_CONTACT_EMAIL: 'jordan@example.com' };
    expect(parseEnv({ ...base, ...owner })).toMatchObject(owner);
    expect(parseEnv(base).LEGAL_OWNER_NAME).toBeUndefined();
    expect(() => parseEnv({ ...base, LEGAL_OWNER_NAME: 'Jordan Example' })).toThrow(
      /both LEGAL_OWNER_NAME/,
    );
    expect(() => parseEnv({ ...base, ...owner, LEGAL_CONTACT_EMAIL: 'jordan' })).toThrow(
      /LEGAL_CONTACT_EMAIL/,
    );
  });

  it('requires a real email provider in production', () => {
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(/RESEND_API_KEY/);
    expect(
      parseEnv({ ...base, NODE_ENV: 'production', RESEND_API_KEY: 're_x' }).RESEND_API_KEY,
    ).toBe('re_x');
  });

  it('uses BETTER_AUTH_URL as the app address when it is set', () => {
    const env = parseEnv(base);
    expect(env.appUrl).toBe('http://localhost:3000');
    expect(env.trustedOrigins).toEqual(['http://localhost:3000']);
  });

  it('on a Vercel preview, uses the branch address and trusts the deployment address too', () => {
    const env = parseEnv({
      ...base,
      BETTER_AUTH_URL: undefined,
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'kickoff-abc123-mo.vercel.app',
      VERCEL_BRANCH_URL: 'kickoff-git-feat-x-mo.vercel.app',
    });
    expect(env.appUrl).toBe('https://kickoff-git-feat-x-mo.vercel.app');
    expect(env.trustedOrigins).toEqual([
      'https://kickoff-git-feat-x-mo.vercel.app',
      'https://kickoff-abc123-mo.vercel.app',
    ]);
  });

  it('in Vercel production, uses the production domain', () => {
    const env = parseEnv({
      ...base,
      BETTER_AUTH_URL: '',
      VERCEL_ENV: 'production',
      VERCEL_URL: 'kickoff-abc123-mo.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: 'kickoff.club',
    });
    expect(env.appUrl).toBe('https://kickoff.club');
    expect(env.trustedOrigins).toEqual([
      'https://kickoff.club',
      'https://kickoff-abc123-mo.vercel.app',
    ]);
  });

  it('requires BETTER_AUTH_URL away from Vercel', () => {
    expect(() => parseEnv({ ...base, BETTER_AUTH_URL: undefined })).toThrow(
      /required unless running on Vercel/,
    );
  });

  it('caps screenshot reading at $4 a month unless told otherwise', () => {
    expect(parseEnv(base).IMPORT_MONTHLY_BUDGET_CENTS).toBe(400);
    expect(parseEnv({ ...base, IMPORT_MONTHLY_BUDGET_CENTS: '' }).IMPORT_MONTHLY_BUDGET_CENTS).toBe(
      400,
    );
    expect(
      parseEnv({ ...base, IMPORT_MONTHLY_BUDGET_CENTS: '50' }).IMPORT_MONTHLY_BUDGET_CENTS,
    ).toBe(50);
    expect(() => parseEnv({ ...base, IMPORT_MONTHLY_BUDGET_CENTS: 'lots' })).toThrow();
  });

  it('lists every problem and never prints a value', () => {
    const secret = 'postgres://user:hunter2@db';
    const run = () => parseEnv({ DATABASE_URL: `${secret} bad`, BETTER_AUTH_SECRET: 'hunter2' });
    expect(run).toThrow(/DATABASE_URL[\s\S]*BETTER_AUTH_SECRET[\s\S]*BETTER_AUTH_URL/);
    expect(run).not.toThrow(/hunter2/);
  });
});
