import { maxNameLength } from '../auth/session.ts';
import { parseEmailChanges } from '../profile/preferences.ts';

import type { EmailPreferences } from '@kickoff/db';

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

type Field<T> = { ok: true; value: T } | { ok: false; error: string };

/** A display name: trimmed, inner runs of spaces collapsed, 1 to 30 characters. */
export const parseName = (raw: FormDataEntryValue | null): Field<string> => {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (name.length === 0) return { ok: false, error: 'Enter the name other players will see.' };
  if (name.length > maxNameLength)
    return { ok: false, error: `Use ${String(maxNameLength)} characters or fewer.` };
  return { ok: true, value: name };
};

/**
 * The same zone under the name this runtime lists it by. Browsers don't all use the same name for
 * a zone: some say `Europe/Kyiv`, others `Europe/Kiev` (#715).
 */
const listedName = (zone: string): string => {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return zone;
  }
};

/** An IANA time zone this runtime knows. */
export const parseTimeZone = (raw: FormDataEntryValue | null): Field<string> => {
  const zone = typeof raw !== 'string' || timeZones.has(raw) ? raw : listedName(raw);
  return typeof zone === 'string' && timeZones.has(zone)
    ? { ok: true, value: zone }
    : { ok: false, error: 'Choose a time zone from the list.' };
};

/** Checks the welcome form. */
export const validateWelcome = (form: FormData): WelcomeResult => {
  const name = parseName(form.get('name'));
  const timeZone = parseTimeZone(form.get('timeZone'));

  const errors: Partial<Record<keyof WelcomeInput, string>> = {};
  if (!name.ok) errors.name = name.error;
  if (!timeZone.ok) errors.timeZone = timeZone.error;

  return name.ok && timeZone.ok
    ? { ok: true, value: { name: name.value, timeZone: timeZone.value } }
    : { ok: false, errors };
};

/**
 * The email choices on the welcome form (#715), sent as JSON in `emails`. The reminder time has a
 * field of its own. Anything that isn't a valid choice is left out, and the default stays.
 */
export const welcomeEmails = (form: FormData): Partial<EmailPreferences> => {
  const emails = form.get('emails');
  let chosen: unknown;
  try {
    chosen = typeof emails === 'string' ? JSON.parse(emails) : undefined;
  } catch {
    chosen = undefined;
  }
  return {
    ...parseEmailChanges(chosen),
    ...parseEmailChanges({ reminderTime: form.get('reminderTime') }),
  };
};
