import { maxNameLength } from '../auth/session.ts';

export interface WelcomeInput {
  name: string;
  timeZone: string;
}

export type WelcomeResult =
  | { ok: true; value: WelcomeInput }
  | { ok: false; errors: Partial<Record<keyof WelcomeInput, string>> };

const timeZones = new Set(Intl.supportedValuesOf('timeZone'));
// `UTC` isn't in every runtime's list, but it is always valid.
timeZones.add('UTC');

/** The time zones offered on the welcome step, from the runtime's own list. */
export const supportedTimeZones = (): string[] => [...timeZones].sort();

/** Checks the welcome form. Names are trimmed and inner runs of spaces collapsed. */
export const validateWelcome = (form: FormData): WelcomeResult => {
  const rawName = form.get('name');
  const rawZone = form.get('timeZone');
  const name = typeof rawName === 'string' ? rawName.trim().replace(/\s+/g, ' ') : '';
  const timeZone = typeof rawZone === 'string' ? rawZone : '';

  const errors: Partial<Record<keyof WelcomeInput, string>> = {};
  if (name.length === 0) errors.name = 'Enter the name other players will see.';
  else if (name.length > maxNameLength)
    errors.name = `Use ${String(maxNameLength)} characters or fewer.`;
  if (!timeZones.has(timeZone)) errors.timeZone = 'Choose a time zone from the list.';

  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, value: { name, timeZone } };
};
