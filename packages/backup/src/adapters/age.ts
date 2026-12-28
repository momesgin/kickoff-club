import { run as runProgram } from '../run.ts';

import type { Run } from '../run.ts';

/** Encrypts a file with an age public key. Only the matching private key can open it. */
export const encryptWithAge = async (
  file: string,
  encryptedFile: string,
  publicKey: string,
  run: Run = runProgram,
): Promise<void> => {
  await run('age', ['--encrypt', '--recipient', publicKey, '--output', encryptedFile, file]);
};
