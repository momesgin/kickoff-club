import { describe, expect, it } from 'vitest';

import { assertLocalDatabase } from './local-only.ts';

describe('assertLocalDatabase', () => {
  it('lets a database on this computer through', () => {
    expect(assertLocalDatabase('postgres://kickoff:kickoff@localhost:5432/kickoff')).toBe(
      'localhost',
    );
    expect(assertLocalDatabase('postgres://u:p@127.0.0.1/kickoff')).toBe('127.0.0.1');
    expect(assertLocalDatabase('postgres://u:p@[::1]:5432/kickoff')).toBe('[::1]');
  });

  it('stops any other database', () => {
    expect(() =>
      assertLocalDatabase('postgres://u:p@ep-calm-sky-123.us-east-2.aws.neon.tech/kickoff'),
    ).toThrow(/only runs against a database on this computer/);
    expect(() => assertLocalDatabase('postgres://u:p@localhost.example.com/kickoff')).toThrow();
  });
});
