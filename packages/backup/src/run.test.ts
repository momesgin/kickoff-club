import { describe, expect, it } from 'vitest';

import { run, safeErrors } from './run.ts';

describe('safeErrors', () => {
  it('keeps what went wrong and drops rows, values, hosts and addresses', () => {
    const shown = safeErrors(
      [
        'pg_restore: error: COPY failed for table "users": ERROR:  duplicate key value violates unique constraint "users_email_unique"',
        'DETAIL:  Key (email)=(sara@example.com) already exists.',
        'CONTEXT:  COPY users, line 1: "some-id	Sara	sara@example.com"',
        'psql: error: connection to server at "ep-1.neon.tech" (10.0.0.1), port 5432 failed: FATAL:  password authentication failed for user "owner"',
        'psql: error: could not use postgresql://owner:secret@ep-1.neon.tech/db or sara@example.com',
      ].join('\n'),
    );
    expect(shown).toContain('pg_restore: error: COPY failed for table "…"');
    expect(shown).toContain('password authentication failed');
    expect(shown).not.toMatch(/sara|neon|10\.0|owner|secret/i);
  });

  it('hides a value that runs over several lines', () => {
    expect(
      safeErrors('psql:/sql/dump.sql:3: ERROR:  invalid input: "first\nerror second"'),
    ).not.toMatch(/first|second/);
  });
});

// Node.js itself is the one program every computer that runs these tests has.
const node = process.execPath;

describe('run', () => {
  it('gives the output, with the extra variables set', async () => {
    await expect(
      run(node, ['-e', 'process.stdout.write(process.env.WORD)'], { WORD: 'hello' }),
    ).resolves.toBe('hello');
  });

  it('fails without repeating the command or its output', async () => {
    const script = "console.log('row-data'); console.error('row-data'); process.exit(1)";
    const error: unknown = await run(node, ['-e', script]).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain('-e failed');
    expect(String(error)).not.toContain('row-data');
  });
});
