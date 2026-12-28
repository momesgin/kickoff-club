import { copyName } from './copies.ts';
import { compareTables } from './tables.ts';

import type { Reason } from './copies.ts';
import type { CopyStore } from './store.ts';

export interface BackUpSteps {
  /** Dumps the database and describes its tables at that moment. */
  readonly dump: () => Promise<{ readonly file: string; readonly tables: string }>;
  /** Restores that dump into an empty database and describes its tables. */
  readonly restore: () => Promise<string>;
  /** Encrypts the dump and gives the encrypted file. */
  readonly encrypt: (file: string) => Promise<string>;
  readonly store: CopyStore;
}

/**
 * Makes one copy: dump, restore it to prove it works, encrypt, upload. The upload comes last, so
 * every stored copy is one that restored.
 */
export const backUp = async (
  { dump, restore, encrypt, store }: BackUpSteps,
  reason: Reason,
  takenAt: Date,
): Promise<{ readonly name: string; readonly tables: number; readonly file: string }> => {
  const { file, tables } = await dump();
  const comparison = compareTables(tables, await restore());
  if (comparison.problems.length > 0) {
    throw new Error(`The dump did not restore correctly:\n${comparison.problems.join('\n')}`);
  }
  const encrypted = await encrypt(file);
  const name = copyName(takenAt, reason);
  await store.save(encrypted, name);
  return { name, tables: comparison.tables, file: encrypted };
};
