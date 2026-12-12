import { REMINDER_TIME_PATTERN } from '@kickoff/core';

import type { EmailPreferences, PoolSummary } from '@kickoff/db';

const reminderTimings = ['off', 'day_before', 'two_hours', 'custom'] as const;
const switches = ['receiptEmails', 'revealAlerts', 'weeklyRecap'] as const;

/**
 * Checks the email settings a client sent. A server action is a public endpoint, so anything that
 * isn't a known setting with a valid value is dropped rather than trusted.
 */
export const parseEmailChanges = (input: unknown): Partial<EmailPreferences> => {
  if (typeof input !== 'object' || input === null) return {};
  const raw = input as Record<string, unknown>;
  const changes: { -readonly [Key in keyof EmailPreferences]?: EmailPreferences[Key] } = {};
  for (const key of switches) {
    const value = raw[key];
    if (typeof value === 'boolean') changes[key] = value;
  }
  const reminder = reminderTimings.find((timing) => timing === raw.reminder);
  if (reminder) changes.reminder = reminder;
  // The custom reminder's time of day (#146): "HH:MM", 24-hour, nothing else.
  if (typeof raw.reminderTime === 'string' && REMINDER_TIME_PATTERN.test(raw.reminderTime))
    changes.reminderTime = raw.reminderTime;
  return changes;
};

const points = (count: number) => `${String(count)} ${count === 1 ? 'point' : 'points'}`;

/** The pool's scoring in one or two sentences, e.g. "1 point per match. A draw counts for the away team." */
export const rulesSentence = (
  rules: Pick<PoolSummary, 'pickStyle' | 'pointsPerCorrectPick' | 'missedPickPoints'>,
): string => {
  const sentences = [
    `${points(rules.pointsPerCorrectPick)} per correct pick.`,
    rules.pickStyle === 'home_away'
      ? 'A draw counts for the away team.'
      : 'Pick home, draw or away.',
  ];
  if (rules.missedPickPoints > 0)
    sentences.push(`A missed pick still gets ${points(rules.missedPickPoints)}.`);
  return sentences.join(' ');
};

/** "Premier League 2026/27 · 12 players" */
export const poolLine = (
  pool: Pick<PoolSummary, 'competitionName' | 'seasonName' | 'playerCount'>,
) =>
  `${pool.competitionName} ${pool.seasonName} · ${String(pool.playerCount)} ${
    pool.playerCount === 1 ? 'player' : 'players'
  }`;

/** How the person signs in, under their email address. */
export const signInMethod = (providers: readonly string[]): string =>
  providers.includes('google') ? 'Signed in with Google' : 'Signed in with an email code';
