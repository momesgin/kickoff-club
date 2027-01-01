// @vitest-environment node
import { schema, updateEmailPreferences } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sendRevealEmails } from './emails.ts';

import type { PickStyle } from '@kickoff/core';
import type { DatabaseConnection } from '@kickoff/db';
import type { EmailMessage, EmailSender } from '@kickoff/email';

const kickoff = new Date('2026-12-13T12:30:00Z');
const now = new Date('2026-12-13T12:35:00Z');
const appUrl = 'https://kickoff.test';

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

describe('sendRevealEmails', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A locked round of one match, with Sam's revealed pick and Sam in the round's table. Sam wants both emails. */
  const setUp = async (
    changes: { receiptEmails?: boolean; revealAlerts?: boolean } = {},
    pickStyle: PickStyle = 'home_away',
  ) => {
    // A round in a fresh season, then the round under test in it, locked at kickoff.
    const first = await make.round(14);
    const [round] = await connection.db
      .insert(schema.rounds)
      .values({ seasonId: first.seasonId, number: 15, lockedAt: kickoff })
      .returning();
    if (!round) throw new Error('inserted');
    const home = await make.team({ shortName: 'Chelsea' });
    const away = await make.team({ shortName: 'Everton' });
    const match = await make.match({
      roundId: round.id,
      kickoffAt: kickoff,
      homeTeamId: home.id,
      awayTeamId: away.id,
    });
    const user = await make.user('Sam');
    await updateEmailPreferences(connection.db, {
      userId: user.id,
      changes: { receiptEmails: true, revealAlerts: true, ...changes },
      now,
    });
    const pool = await make.pool(round.seasonId, user.id, pickStyle);
    const membership = await make.membership({ poolId: pool.id, userId: user.id });
    await connection.db.insert(schema.picks).values({
      userId: user.id,
      matchId: match.id,
      side: 'home',
      sideRevealedAt: kickoff,
      homeGoals: 2,
      awayGoals: 1,
      scoreRevealedAt: kickoff,
    });
    await connection.db.insert(schema.roundStandings).values({
      poolId: pool.id,
      roundId: round.id,
      membershipId: membership.id,
      roundPoints: 0,
      correct: 0,
      wrong: 0,
      missed: 0,
      totalPoints: 0,
      rank: 1,
    });
    return { user };
  };

  it('sends one email per player and round, with their picks and a link to results', async () => {
    const { user } = await setUp();
    const mail = inbox();

    expect(await sendRevealEmails({ db: connection.db, email: mail.sender, appUrl, now })).toEqual({
      sent: 1,
      failed: 0,
    });
    await sendRevealEmails({ db: connection.db, email: mail.sender, appUrl, now });

    const mine = mail.sent.filter((message) => message.to === user.email);
    expect(mine).toHaveLength(1);
    expect(mine[0]?.subject).toBe('Matchweek 15 picks are open');
    expect(mine[0]?.text).toContain('- Chelsea v Everton: You picked Chelsea');
    expect(mine[0]?.text).toMatch(/https:\/\/kickoff\.test\/leagues\/[0-9a-f-]{36}\/everyone\/15/);
  });

  it('shows the typed score in a score league', async () => {
    const { user } = await setUp({}, 'score');
    const mail = inbox();

    await sendRevealEmails({ db: connection.db, email: mail.sender, appUrl, now });

    const mine = mail.sent.find((message) => message.to === user.email);
    expect(mine?.text).toContain('- Chelsea v Everton: You picked Chelsea 2–1 Everton');
  });

  it('leaves out the picks when receipts are off', async () => {
    const { user } = await setUp({ receiptEmails: false });
    const mail = inbox();

    await sendRevealEmails({ db: connection.db, email: mail.sender, appUrl, now });

    const [email] = mail.sent.filter((message) => message.to === user.email);
    expect(email?.text).not.toContain('You picked');
    expect(email?.text).toContain('because reveal alerts are on');
  });

  it('tries again on the next run when the send fails', async () => {
    const { user } = await setUp();
    const failing: EmailSender = { send: () => Promise.reject(new Error('down')) };
    const error = console.error;
    console.error = () => undefined;
    try {
      const run = await sendRevealEmails({ db: connection.db, email: failing, appUrl, now });
      expect(run.failed).toBeGreaterThan(0);
    } finally {
      console.error = error;
    }

    const mail = inbox();
    await sendRevealEmails({ db: connection.db, email: mail.sender, appUrl, now });
    expect(mail.sent.filter((message) => message.to === user.email)).toHaveLength(1);
  });

  it('sends nothing when both emails are off', async () => {
    const { user } = await setUp({ receiptEmails: false, revealAlerts: false });
    const mail = inbox();

    await sendRevealEmails({ db: connection.db, email: mail.sender, appUrl, now });

    expect(mail.sent.filter((message) => message.to === user.email)).toEqual([]);
  });
});
