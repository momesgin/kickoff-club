/** The signed-in person, as the app sees them. Nothing from the auth library leaks past here. */
export interface CurrentUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly timeZone: string;
  /** False until the first sign-in step (name and time zone) is done. */
  readonly onboarded: boolean;
}

/** Longest display name, matching the database check and the design rules. */
export const maxNameLength = 30;

/**
 * A starting display name for a new account: the Google name, or the part of the email before
 * the @. The person confirms or changes it on the welcome step.
 */
export const initialName = (name: string | undefined, email: string): string => {
  const options = [name?.trim() ?? '', (email.split('@')[0] ?? '').trim()];
  const chosen = options.find((option) => option !== '') ?? 'Player';
  const trimmed = chosen.slice(0, maxNameLength).trim();
  return trimmed === '' ? 'Player' : trimmed;
};
