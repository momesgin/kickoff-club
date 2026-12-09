// The email someone is signing in with, kept for the code step. Session storage stays in this
// tab and is cleared when it closes, and keeps the address out of the URL (and so out of logs).
const key = 'kickoff.sign-in-email';

const maxEmailLength = 254;
const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const codeShape = /^\d{6}$/;

export const rememberEmail = (email: string): void => {
  sessionStorage.setItem(key, email);
};

export const recallEmail = (): string | null => sessionStorage.getItem(key);

export const forgetEmail = (): void => {
  sessionStorage.removeItem(key);
};

/**
 * Reads `email` and `code` from the link in the sign-in email. They sit in the URL fragment
 * (after #), which browsers never send to the server. Anyone can craft such a link, so values
 * that don't look like an email or a 6-digit code are dropped, and the caller must still ask
 * the person to confirm before signing in.
 */
export const readLinkFragment = (hash: string): { email: string | null; code: string | null } => {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const email = params.get('email')?.trim() ?? '';
  const code = params.get('code') ?? '';
  return {
    email: email.length <= maxEmailLength && emailShape.test(email) ? email : null,
    code: codeShape.test(code) ? code : null,
  };
};
