import { describe, expect, it } from 'vitest';

import { compareTables, KEY_TABLES } from './tables.ts';

const list = (changes: Record<string, string> = {}, leaveOut: string[] = []) =>
  KEY_TABLES.filter((name) => !leaveOut.includes(name))
    .map((name) => `${name}|${changes[name] ?? '3|abc'}\n`)
    .join('');

describe('compareTables', () => {
  it('finds nothing when every table is the same', () => {
    expect(compareTables(list(), list())).toEqual({ tables: 6, problems: [] });
  });

  it('names a table with other rows, even when the number of rows is the same', () => {
    const { problems } = compareTables(list(), list({ 'public.picks': '3|def' }));
    expect(problems).toEqual(['public.picks is different after the restore']);
  });

  it('names a table that is missing after the restore, or new', () => {
    expect(compareTables(list(), list({}, ['public.users'])).problems).toHaveLength(1);
    expect(compareTables(list(), `${list()}public.extra|0|x\n`).problems).toHaveLength(1);
  });

  it('refuses a dump without a key table, even when the restore matches it', () => {
    const without = list({}, ['public.results']);
    expect(compareTables(without, without).problems).toEqual(['public.results is not in the dump']);
  });

  it('refuses an empty list', () => {
    expect(compareTables('', '').problems).toHaveLength(KEY_TABLES.length);
  });
});
