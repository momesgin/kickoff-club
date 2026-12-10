// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { hasJobSecret } from './job-secret.ts';

const secret = 'a'.repeat(40);
const request = (authorization?: string) =>
  new Request('https://kickoff.test/api/jobs/reminders', {
    method: 'POST',
    headers: authorization === undefined ? {} : { authorization },
  });

describe('hasJobSecret', () => {
  it('accepts the configured secret as a bearer token', () => {
    expect(hasJobSecret(request(`Bearer ${secret}`), secret)).toBe(true);
  });

  it('refuses a wrong, missing or malformed token', () => {
    expect(hasJobSecret(request(`Bearer ${'b'.repeat(40)}`), secret)).toBe(false);
    expect(hasJobSecret(request(), secret)).toBe(false);
    expect(hasJobSecret(request(secret), secret)).toBe(false);
    expect(hasJobSecret(request('Bearer '), secret)).toBe(false);
  });

  it('refuses everything when no secret is configured', () => {
    expect(hasJobSecret(request('Bearer '), undefined)).toBe(false);
    expect(hasJobSecret(request(`Bearer ${secret}`), undefined)).toBe(false);
  });
});
