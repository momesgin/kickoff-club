import { describe, expect, it } from 'vitest';

import { loadDbEnv } from './env.ts';

describe('loadDbEnv', () => {
  it('accepts a postgres:// URL', () => {
    const url = 'postgres://kickoff:kickoff@localhost:5432/kickoff';
    expect(loadDbEnv({ DATABASE_URL: url })).toEqual({ DATABASE_URL: url });
  });

  it('accepts the postgresql:// spelling', () => {
    const url = 'postgresql://user:secret@example.neon.tech/app?sslmode=require';
    expect(loadDbEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => loadDbEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a URL for another protocol', () => {
    expect(() => loadDbEnv({ DATABASE_URL: 'mysql://localhost/app' })).toThrow(
      /must be a postgres:\/\/ URL/,
    );
  });

  it('does not echo the connection string, which holds the password', () => {
    const run = () => loadDbEnv({ DATABASE_URL: 'mysql://user:hunter2@localhost/app' });
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).not.toThrow(/hunter2/);
  });
});
