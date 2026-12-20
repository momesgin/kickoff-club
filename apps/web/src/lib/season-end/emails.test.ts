// @vitest-environment node
import { schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { sendSeasonEndEmails } from './emails.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { EmailMessage, EmailSender } from '@kickoff/email';

const lastMatchDay = new Date('2027-05-23T15:00:00Z');
const now = new Date('2027-05-23T18:00:00Z');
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

describe('sendSeasonEndEmails', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A season whose last round is played and revealed, with Sara first and Sam second. */
  const setUp = async () => {
    // A round in a fresh season, then the last round in it, locked at kickoff.
    const first = await make.round(37);
    const [round] = await connection.db
      .insert(schema.rounds)
      .values({ seasonId: first.seasonId, number: 38, lockedAt: lastMatchDay })
      .returning();
    if (!round) throw new Error('inserted');
    await make.match({ roundId: round.id, kickoffAt: lastMatchDay, status: 'finished' });
    const sam = await make.user('Sam');
    const sara = await make.user('Sara');
    const pool = await make.pool(round.seasonId, sam.id);
    const rows = [
      { membership: await make.membership({ poolId: pool.id, userId: sara.id }), rank: 1 },
      {
        membership: await make.membership({ poolId: pool.id, userId: sam.id, role: 'admin' }),
        rank: 2,
      },
    ];
    await connection.db.insert(schema.roundStandings).values(
      rows.map(({ membership, rank }) => ({
        poolId: pool.id,
        roundId: round.id,
        membershipId: membership.id,
        roundPoints: 3 - rank,
        correct: 3 - rank,
        exact: 0,
        wrong: rank - 1,
        missed: 0,
        totalPoints: 3 - rank,
        rank,
      })),
    );
    return { pool, sam, sara };
  };

  it('sends each player one recap with their place and a link to the final table', async () => {
    const { pool, sam, sara } = await setUp();
    const { sent, sender } = inbox();

    const run = await sendSeasonEndEmails({ db: connection.db, email: sender, appUrl, now });

    const mine = sent.filter((message) => [sam.email, sara.email].includes(message.to));
    expect(mine).toHaveLength(2);
    const toSam = mine.find((message) => message.to === sam.email);
    expect(toSam?.subject).toBe(`The 2026/27 season of ${pool.name} is over`);
    expect(toSam?.text).toContain('You finished 2nd of 2 with 1 point.');
    expect(toSam?.text).toContain('Sara finished first with 2 points.');
    expect(toSam?.text).toContain(`Final table: ${appUrl}/leagues/${pool.id}/table`);
    const toSara = mine.find((message) => message.to === sara.email);
    expect(toSara?.text).toContain('You finished 1st of 2 with 2 points.');
    expect(toSara?.text).not.toContain('finished first');
    expect(run.failed).toBe(0);

    const again = inbox();
    await sendSeasonEndEmails({ db: connection.db, email: again.sender, appUrl, now });
    expect(again.sent.filter((message) => message.to === sam.email)).toHaveLength(0);
  });

  it('gives a failed send back, so the next run tries again', async () => {
    const { sam } = await setUp();
    const failing: EmailSender = { send: () => Promise.reject(new Error('down')) };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const run = await sendSeasonEndEmails({ db: connection.db, email: failing, appUrl, now });
    expect(run.failed).toBeGreaterThan(0);

    const { sent, sender } = inbox();
    await sendSeasonEndEmails({ db: connection.db, email: sender, appUrl, now });
    expect(sent.filter((message) => message.to === sam.email)).toHaveLength(1);
  });
});
