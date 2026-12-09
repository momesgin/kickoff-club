import type { EmailMessage, EmailSender } from '../sender.ts';

/**
 * Development only: prints the email to the server terminal instead of sending it, so sign-in
 * works locally without an email account. Never used in production (the app's env check
 * requires a real provider there).
 */
export const createConsoleSender = (
  write: (line: string) => void = (line) => {
    process.stderr.write(`${line}\n`);
  },
): EmailSender => ({
  send({ to, subject, text }: EmailMessage) {
    write(`\n── Email (not sent: development) ──\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return Promise.resolve();
  },
});
