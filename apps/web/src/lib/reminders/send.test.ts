// @vitest-environment node
import { completeOnboarding, schema, updateEmailPreferences } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { sendDeadlineReminders } from './send.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { EmailMessage, EmailSender } from '@kickoff/email';

const kickoff = new Date('2026-12-13T12:30:00Z');
const appUrl = 'https://kickoff.test';
const hoursBefore = (hours: number) => new Date(kickoff.getTime() - hours * 3_600_000);

const inbox = () => {
  const sent: EmailMessage[] = [];
  const sender: EmailSender = {
    send: (message) => {
      sent.push(message);
      return Promise.resolve();
    },
  };
  return { sent, sender };
};

describe('sendDeadlineReminders', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A round of one match, and one player with the given reminder timing, in their own league. */
  const setUp = async (
    reminder: 'off' | 'day_before' | 'two_hours' | 'custom',
    reminderTime?: string,
  ) => {
    const round = await make.round(15);
    const match = await make.match({ roundId: round.id, kickoffAt: kickoff });
    const user = await make.user('Sam');
    await completeOnboarding(connection.db, {
      userId: user.id,
      name: 'Sam',
      timeZone: 'Europe/London',
      now: hoursBefore(48),
    });
    await updateEmailPreferences(connection.db, {
      userId: user.id,
      changes: { reminder, ...(reminderTime !== undefined && { reminderTime }) },
      now: hoursBefore(48),
    });
    const pool = await make.pool(round.seasonId, user.id);
    await make.membership({ poolId: pool.id, userId: user.id });
    return { user, round, match };
  };

  /** Puts the player in a second league, "Work league", in the same season. */
  const joinSecondLeague = async (userId: string, seasonId: string) => {
    const [pool] = await connection.db
      .insert(schema.pools)
      .values({
        seasonId,
        name: 'Work league',
        inviteCode: `work-${userId}`,
        createdBy: (await make.user('Kim')).id,
      })
      .returning();
    await connection.db
      .insert(schema.poolRules)
      .values({ poolId: pool?.id ?? '', pickStyle: 'home_away' });
    await make.membership({ poolId: pool?.id ?? '', userId });
  };

  const run = (sender: EmailSender, now: Date) =>
    sendDeadlineReminders({ db: connection.db, email: sender, appUrl, now });

  it('reminds each player once, when their own timing comes', async () => {
    const { user } = await setUp('two_hours');
    const mail = inbox();
    const mine = () => mail.sent.filter((message) => message.to === user.email);

    await run(mail.sender, hoursBefore(5));
    expect(mine()).toHaveLength(0);

    await run(mail.sender, hoursBefore(1.5));
    await run(mail.sender, hoursBefore(1));
    expect(mine()).toHaveLength(1);
    expect(mine()[0]?.subject).toBe('Matchweek 15 locks in 2 hours: 1 pick to make');
    expect(mine()[0]?.text).toContain('Picks lock at Sun 13 Dec · 12:30.');
  });

  it('sends one reminder to a player in two leagues, naming both (#448)', async () => {
    const { user, round } = await setUp('two_hours');
    await joinSecondLeague(user.id, round.seasonId);
    const mail = inbox();
    const mine = () => mail.sent.filter((message) => message.to === user.email);

    await run(mail.sender, hoursBefore(1.5));
    await run(mail.sender, hoursBefore(1));

    expect(mine()).toHaveLength(1);
    expect(mine()[0]?.text).toContain(
      'Each pick counts in all your leagues: Friday Five-a-side and Work league.',
    );
    expect(mine()[0]?.text).toContain('Make my picks: https://kickoff.test/picks');
  });

  it('sends nothing to a player in two leagues who has picked every match', async () => {
    const { user, round, match } = await setUp('two_hours');
    await joinSecondLeague(user.id, round.seasonId);
    await connection.db
      .insert(schema.picks)
      .values({ userId: user.id, matchId: match.id, sideCiphertext: 'sealed', sideDrandRound: 1 });
    const mail = inbox();

    await run(mail.sender, hoursBefore(1));

    expect(mail.sent.filter((message) => message.to === user.email)).toEqual([]);
  });

  it('sends a custom reminder at the player’s own time (#146)', async () => {
    // 20:00 in London the evening before a Sunday 12:30 kickoff.
    const { user } = await setUp('custom', '20:00');
    const mail = inbox();
    const mine = () => mail.sent.filter((message) => message.to === user.email);

    await run(mail.sender, new Date('2026-12-12T19:55:00Z'));
    expect(mine()).toHaveLength(0);

    await run(mail.sender, new Date('2026-12-12T20:05:00Z'));
    await run(mail.sender, hoursBefore(1));
    expect(mine()).toHaveLength(1);
    expect(mine()[0]?.subject).toBe('Matchweek 15 locks in 16 hours: 1 pick to make');
  });

  it('sends nothing to players who turned reminders off', async () => {
    const { user } = await setUp('off');
    const mail = inbox();

    await run(mail.sender, hoursBefore(1));

    expect(mail.sent.filter((message) => message.to === user.email)).toEqual([]);
  });

  it('tries again on the next run when the email fails', async () => {
    const { user } = await setUp('day_before');
    const failing: EmailSender = { send: () => Promise.reject(new Error('down')) };
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const first = await run(failing, hoursBefore(20));
    const mail = inbox();
    await run(mail.sender, hoursBefore(19));

    expect(first.failed).toBeGreaterThanOrEqual(1);
    expect(mail.sent.filter((message) => message.to === user.email)).toHaveLength(1);
    expect(quiet).toHaveBeenCalledWith('Deadline reminder failed to send', 'Error');
    quiet.mockRestore();
  });
});
