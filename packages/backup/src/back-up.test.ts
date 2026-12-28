import { describe, expect, it } from 'vitest';

import { backUp } from './back-up.ts';
import { KEY_TABLES } from './tables.ts';

const tables = KEY_TABLES.map((name) => `${name}|1|abc\n`).join('');

const setup = (restored: () => Promise<string>) => {
  const saved: [string, string][] = [];
  return {
    saved,
    steps: {
      dump: () => Promise.resolve({ file: 'copy.dump', tables }),
      restore: restored,
      encrypt: (file: string) => Promise.resolve(`${file}.age`),
      store: {
        save: (file: string, name: string) => {
          saved.push([file, name]);
          return Promise.resolve();
        },
        names: () => Promise.resolve([]),
      },
    },
  };
};

const takenAt = new Date('2026-12-28T10:23:05Z');

describe('backUp', () => {
  it('stores the encrypted file, never the plain dump', async () => {
    const { saved, steps } = setup(() => Promise.resolve(tables));
    const copy = await backUp(steps, 'nightly', takenAt);
    expect(copy.tables).toBe(KEY_TABLES.length);
    expect(saved).toEqual([['copy.dump.age', '2026-12-28T10-23-05Z-nightly.dump.age']]);
  });

  it('stores nothing when the restored tables are different', async () => {
    const { saved, steps } = setup(() => Promise.resolve(tables.replace('users|1', 'users|0')));
    await expect(backUp(steps, 'nightly', takenAt)).rejects.toThrow('public.users is different');
    expect(saved).toEqual([]);
  });

  it('stores nothing when the restore fails', async () => {
    const { saved, steps } = setup(() => Promise.reject(new Error('pg_restore failed')));
    await expect(backUp(steps, 'migration', takenAt)).rejects.toThrow('pg_restore failed');
    expect(saved).toEqual([]);
  });
});
