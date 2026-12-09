// The email someone is signing in with, kept for the code step. Session storage stays in this
// tab and is cleared when it closes, and keeps the address out of the URL (and so out of logs).
const key = 'kickoff.sign-in-email';

export const rememberEmail = (email: string): void => {
  sessionStorage.setItem(key, email);
};

export const recallEmail = (): string | null => sessionStorage.getItem(key);

export const forgetEmail = (): void => {
  sessionStorage.removeItem(key);
};

/**
 * Reads `email` and `code` from the link in the sign-in email. They sit in the URL fragment
 * (after #), which browsers never send to the server.
 */
export const readLinkFragment = (hash: string): { email: string | null; code: string | null } => {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const code = params.get('code');
  return { email: params.get('email'), code: code && /^\d{6}$/.test(code) ? code : null };
};
