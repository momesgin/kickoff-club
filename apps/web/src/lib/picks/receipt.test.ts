// @vitest-environment node
import { completeOnboarding, saveSealedPicks, updateEmailPreferences } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sealedReceipt, sendSealedReceiptOnce } from './receipt.ts';

import type { DatabaseConnection } from '@kickoff/db';
import type { EmailMessage, EmailSender } from '@kickoff/email';

const saturday = new Date('2026-12-12T12:30:00Z');
const sunday = new Date('2026-12-13T14:00:00Z');
const friday = new Date('2026-12-11T10:00:00Z');
const appUrl = 'https://kickoff.test';

describe('sealedReceipt', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round(15);
    const user = await make.user('Mo');
    await completeOnboarding(connection.db, {
      userId: user.id,
      name: 'Mo',
      timeZone: 'Europe/London',
      now: friday,
    });
    const pool = await make.pool(round.seasonId, user.id);
    const membership = await make.membership({ poolId: pool.id, userId: user.id });
    const team = (shortName: string) => make.team({ shortName });
    const chelsea = await make.match({
      roundId: round.id,
      kickoffAt: saturday,
      homeTeamId: (await team('Chelsea')).id,
      awayTeamId: (await team('Everton')).id,
    });
    await make.match({
      roundId: round.id,
      kickoffAt: saturday,
      status: 'postponed',
      homeTeamId: (await team('Bournemouth')).id,
      awayTeamId: (await team('Fulham')).id,
    });
    await make.match({
      roundId: round.id,
      kickoffAt: sunday,
      homeTeamId: (await team('Leeds')).id,
      awayTeamId: (await team('Brentford')).id,
    });
    await saveSealedPicks(connection.db, {
      membershipId: membership.id,
      roundId: round.id,
      picks: [{ matchId: chelsea.id, ciphertext: 'sealed', drandRound: 5_000_000 }],
      now: friday,
    });
    const ids = { userId: user.id, membershipId: membership.id, roundId: round.id };
    return { user, ids, poolId: pool.id };
  };

  it('says which matches were picked, never which side', async () => {
    const { user, ids, poolId } = await setUp();

    expect(await sealedReceipt(connection.db, { ...ids, appUrl, now: friday })).toEqual({
      to: user.email,
      poolName: 'Friday Five-a-side',
      roundTitle: 'Matchweek 15',
      deadline: 'Sat 12 Dec · 12:30',
      picksUrl: `https://kickoff.test/pools/${poolId}/picks`,
      settingsUrl: 'https://kickoff.test/profile',
      groups: [
        {
          label: 'Sat 12 Dec · 12:30',
          matches: [
            { home: 'Chelsea', away: 'Everton', pick: 'sealed' },
            { home: 'Bournemouth', away: 'Fulham', pick: null, note: 'Postponed' },
          ],
        },
        {
          label: 'Sun 13 Dec · 14:00',
          matches: [{ home: 'Leeds', away: 'Brentford', pick: null }],
        },
      ],
    });
  });

  it('sends nothing to someone who turned receipts off', async () => {
    const { ids } = await setUp();
    await updateEmailPreferences(connection.db, {
      userId: ids.userId,
      changes: { receiptEmails: false },
      now: friday,
    });

    expect(await sealedReceipt(connection.db, { ...ids, appUrl, now: friday })).toBeNull();
  });

  it('sends nothing for a membership that isn’t the person’s own', async () => {
    const { ids } = await setUp();
    const stranger = await make.user();

    expect(
      await sealedReceipt(connection.db, { ...ids, userId: stranger.id, appUrl, now: friday }),
    ).toBeNull();
  });

  describe('sendSealedReceiptOnce', () => {
    const outbox = () => {
      const sent: EmailMessage[] = [];
      const sender: EmailSender = {
        send: (message) => {
          sent.push(message);
          return Promise.resolve();
        },
      };
      return { sent, sender };
    };

    it('sends the receipt once per round, not again after a change', async () => {
      const { ids, user } = await setUp();
      const { sent, sender } = outbox();
      const input = { ...ids, appUrl, now: friday };

      expect(await sendSealedReceiptOnce(connection.db, sender, input)).toBe('sent');
      expect(await sendSealedReceiptOnce(connection.db, sender, input)).toBe('already-sent');
      expect(sent.map((message) => message.to)).toEqual([user.email]);
    });

    it('tries again on the next save when the send failed', async () => {
      const { ids } = await setUp();
      const input = { ...ids, appUrl, now: friday };
      const failing: EmailSender = { send: () => Promise.reject(new Error('down')) };
      const { sent, sender } = outbox();

      await expect(sendSealedReceiptOnce(connection.db, failing, input)).rejects.toThrow('down');
      expect(await sendSealedReceiptOnce(connection.db, sender, input)).toBe('sent');
      expect(sent).toHaveLength(1);
    });
  });
});
