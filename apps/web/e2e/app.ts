import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The web app, started by the tests, and what it printed. */
export interface App {
  readonly url: string;
  /** Where the output is now. A sign-in code printed after this belongs to the next sign-in. */
  mark(): number;
  /** The sign-in code that the app printed for this email after `from`, waiting for it. */
  signInCode(email: string, from: number): Promise<string>;
  stop(): Promise<void>;
}

const appDir = fileURLToPath(new URL('..', import.meta.url));

const isUp = async (url: string) => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
};

/** The code in the sign-in email to this address that the app printed, if it has. */
export const findSignInCode = (printed: string, email: string): string | undefined => {
  const at = printed.indexOf(`To: ${email}`);
  if (at === -1) return undefined;
  return /Subject: (\d{6}) is your/u.exec(printed.slice(at))?.[1];
};

export const waitFor = async <T>(
  what: string,
  check: () => T | undefined,
  ms: number,
): Promise<T> => {
  const until = Date.now() + ms;
  for (;;) {
    const found = check();
    if (found !== undefined) return found;
    if (Date.now() > until) throw new Error(`Gave up waiting for ${what}.`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
};

/**
 * Starts `next dev` on its own port, so the tests can read the sign-in codes it prints (with
 * RESEND_API_KEY empty, emails go to the terminal). It uses the database in the root .env, which
 * must be a local one with the demo data loaded (see the README).
 */
export const startApp = async ({
  port = 3000,
  logFile,
}: { port?: number; logFile?: string } = {}): Promise<App> => {
  const url = `http://localhost:${String(port)}`;
  if (await isUp(url)) {
    throw new Error(
      `Something already runs on ${url}. Stop your own pnpm dev first: the tests start the app themselves, to read the sign-in codes it prints.`,
    );
  }
  const child = spawn('pnpm', ['exec', 'next', 'dev', '--port', String(port)], {
    cwd: appDir,
    env: { ...process.env, BETTER_AUTH_URL: url, RESEND_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  let output = '';
  // The log file lets the tests, which run in other processes, read the sign-in codes too.
  if (logFile) {
    mkdirSync(dirname(logFile), { recursive: true });
    writeFileSync(logFile, '');
  }
  const keep = (chunk: Buffer) => {
    output += chunk.toString();
    if (logFile) appendFileSync(logFile, chunk);
  };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);

  const stop = async () => {
    if (child.exitCode !== null || child.pid === undefined) return;
    const exited = new Promise((resolve) => child.once('exit', resolve));
    // The whole process group: pnpm, next and its workers.
    process.kill(-child.pid, 'SIGTERM');
    await exited;
  };

  try {
    const started = Date.now();
    while (!(await isUp(url))) {
      if (child.exitCode !== null) throw new Error(`The app stopped while starting:\n${output}`);
      if (Date.now() - started > 120_000) throw new Error(`The app didn't start:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  } catch (error) {
    await stop();
    throw error;
  }

  return {
    url,
    mark: () => output.length,
    signInCode: (email, from) =>
      waitFor(
        `the sign-in code for ${email}`,
        () => findSignInCode(output.slice(from), email),
        15_000,
      ),
    stop,
  };
};
