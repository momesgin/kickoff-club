import { readFileSync, statSync } from 'node:fs';

import { findSignInCode, waitFor } from './app.ts';
import { appLogPath } from './player.ts';

/** Where the app's log ends now. A code printed after this belongs to the next sign-in. */
export const appLogMark = (): number => statSync(appLogPath).size;

/** The code the app printed for this email after `from`, from the log global setup keeps. */
export const signInCodeFromLog = (email: string, from: number): Promise<string> =>
  waitFor(
    `the sign-in code for ${email}`,
    () => findSignInCode(readFileSync(appLogPath).subarray(from).toString(), email),
    15_000,
  );
