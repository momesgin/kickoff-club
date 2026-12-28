import { execFile } from 'node:child_process';

/** Runs a program and gives what it printed. `env` is added to this process's own variables. */
export type Run = (
  program: string,
  args: readonly string[],
  env?: Readonly<Record<string, string>>,
) => Promise<string>;

// Starts with the program's own prefix, so the rest of a value with line breaks never matches.
const ERROR_LINE =
  /^(psql|pg_\w+|age|docker)\b.*(error|fatal)|^ERROR: \(gcloud|^Error response from daemon/i;

/**
 * The part of a program's error output that is safe in a public log. Postgres quotes values and
 * prints whole rows (DETAIL, CONTEXT) when something goes wrong, so only the first line of each
 * error is kept, without anything in quotes or brackets.
 */
export const safeErrors = (stderr: string): string =>
  stderr
    .split('\n')
    .filter((line) => ERROR_LINE.test(line))
    .slice(0, 5)
    .map((line) =>
      line
        .replaceAll(/postgres(ql)?:\/\/\S+/gi, '…')
        .replaceAll(/"[^"]*("|$)/g, '"…"')
        .replaceAll(/\([^)]*(\)|$)/g, '(…)')
        .replaceAll(/\S+@\S+/g, '…'),
    )
    .join('\n');

export const run: Run = (program, args, env = {}) =>
  new Promise((resolve, reject) => {
    execFile(
      program,
      args,
      { env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error === null) resolve(stdout);
        // Not the original error: its message holds everything the program printed.
        else
          reject(
            new Error(
              `${program} ${args[0] ?? ''} failed.\n${safeErrors(stderr) || 'Its error is not shown here, because this log is public.'}`,
            ),
          );
      },
    );
  });
