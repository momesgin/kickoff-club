import { describe, expect, it, vi } from 'vitest';

import { createTlockTimelock } from './adapters/tlock.ts';
import { latestRound, QUICKNET, roundAt, roundTime } from './chain.ts';
import { decodePick, encodePick, SealedPickError, type PickPayload } from './payload.ts';
import { checkSealedPick, openPick, sealPick } from './picks.ts';
import { fakeDrand } from './testing.ts';
import { readSealedHeader, TooEarlyError } from './timelock.ts';

// tlock-js logs every beacon it fetches. Beacons are public, but the noise hides test output.
vi.spyOn(console, 'log').mockImplementation(() => undefined);

const drand = fakeDrand();
// A past deadline: tlock-js also checks the real clock before opening.
const deadline = new Date('2026-11-28T15:00:00Z');
const round = roundAt(drand.chain, deadline);
const afterDeadline = () => new Date('2026-11-28T15:00:05Z');
const beforeDeadline = () => new Date('2026-11-28T14:59:59Z');

const pick: PickPayload = {
  userId: '0b9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a10',
  matchId: '7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f',
  side: 'away',
};

describe('roundAt and roundTime', () => {
  it('picks the first round published at or after the deadline', () => {
    expect(roundTime(drand.chain, round).getTime()).toBeGreaterThanOrEqual(deadline.getTime());
    expect(roundTime(drand.chain, round - 1).getTime()).toBeLessThan(deadline.getTime());
  });

  it('lands exactly on a round when the deadline does', () => {
    const exact = roundTime(QUICKNET, 1000);
    expect(roundAt(QUICKNET, exact)).toBe(1000);
  });

  it('starts at round 1 before genesis', () => {
    expect(roundAt(QUICKNET, new Date('2020-01-01T00:00:00Z'))).toBe(1);
  });

  it('rejects impossible input', () => {
    expect(() => roundTime(QUICKNET, 0)).toThrow(RangeError);
    expect(() => roundAt(QUICKNET, new Date('nope'))).toThrow(RangeError);
    expect(() => latestRound(QUICKNET, new Date('nope'))).toThrow(RangeError);
  });
});

describe('latestRound', () => {
  it('is the deadline’s round from the moment it is published, and the one before until then', () => {
    const opens = roundTime(drand.chain, round);
    expect(latestRound(drand.chain, opens)).toBe(round);
    expect(latestRound(drand.chain, new Date(opens.getTime() - 1))).toBe(round - 1);
    expect(latestRound(drand.chain, new Date(opens.getTime() + 2_999))).toBe(round);
  });
});

describe('encodePick and decodePick', () => {
  it('round-trips a pick', () => {
    expect(decodePick(encodePick(pick))).toEqual(pick);
  });

  it('encodes every side to the same length, so size gives nothing away', () => {
    const lengths = (['home', 'draw', 'away'] as const).map(
      (side) => encodePick({ ...pick, side }).length,
    );
    expect(new Set(lengths).size).toBe(1);
  });

  it('refuses ids that are not lower-case UUIDs', () => {
    expect(() => encodePick({ ...pick, matchId: 'match-1' })).toThrow(RangeError);
    expect(() => encodePick({ ...pick, userId: pick.userId.toUpperCase() })).toThrow(RangeError);
  });

  it.each([
    // Version 1 named the pool membership. Those picks were dropped with #445.
    'v1:0b9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a10:7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f:a',
    'v3:0b9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a10:7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f:a',
    'v2:0b9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a10:7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f:x',
    'v2:------------------------------------:7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f:h',
    'home',
  ])('rejects %s', (text) => {
    expect(() => decodePick(new TextEncoder().encode(text))).toThrow(SealedPickError);
  });
});

describe('sealing and opening a pick', () => {
  it('opens once the deadline round is published', async () => {
    const sealed = await sealPick(
      createTlockTimelock({ chain: drand.chain }),
      drand.chain,
      pick,
      deadline,
    );
    const opener = createTlockTimelock({
      chain: drand.chain,
      beacons: drand.beaconsUpTo(round),
      now: afterDeadline,
    });

    expect(sealed.drandRound).toBe(round);
    await expect(openPick(opener, sealed.ciphertext, pick)).resolves.toBe('away');
  });

  it('refuses to open before the deadline, without asking drand', async () => {
    const sealed = await sealPick(
      createTlockTimelock({ chain: drand.chain }),
      drand.chain,
      pick,
      deadline,
    );
    const beacons = drand.beaconsUpTo(round);
    const get = vi.spyOn(beacons, 'get');
    const opener = createTlockTimelock({ chain: drand.chain, beacons, now: beforeDeadline });

    const error = await openPick(opener, sealed.ciphertext, pick).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TooEarlyError);
    expect(error).toMatchObject({ round, opensAt: roundTime(drand.chain, round) });
    expect(get).not.toHaveBeenCalled();
  });

  it('cannot be opened with an earlier round’s key', async () => {
    const sealed = await sealPick(
      createTlockTimelock({ chain: drand.chain }),
      drand.chain,
      pick,
      deadline,
    );
    // A beacon source that answers with the previous round's signature, as a cheat might try.
    const opener = createTlockTimelock({
      chain: drand.chain,
      beacons: { get: (r) => Promise.resolve({ ...drand.sign(r - 1), round: r }) },
      now: afterDeadline,
    });

    await expect(openPick(opener, sealed.ciphertext, pick)).rejects.toThrow();
  });

  it('checks a round’s beacon once and reuses it for the round’s other picks', async () => {
    const sealer = createTlockTimelock({ chain: drand.chain });
    const other = { ...pick, userId: '11111111-2222-4333-8444-555555555555' };
    const first = await sealPick(sealer, drand.chain, pick, deadline);
    const second = await sealPick(sealer, drand.chain, other, deadline);
    const beacons = drand.beaconsUpTo(round);
    const get = vi.spyOn(beacons, 'get');
    const opener = createTlockTimelock({ chain: drand.chain, beacons, now: afterDeadline });

    await expect(openPick(opener, first.ciphertext, pick)).resolves.toBe('away');
    await expect(openPick(opener, second.ciphertext, other)).resolves.toBe('away');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not keep a beacon that failed the check', async () => {
    const sealed = await sealPick(
      createTlockTimelock({ chain: drand.chain }),
      drand.chain,
      pick,
      deadline,
    );
    // The first answer carries the previous round's signature; the next one is the real beacon.
    const get = vi
      .fn((r: number) => Promise.resolve(drand.sign(r)))
      .mockImplementationOnce((r) => Promise.resolve({ ...drand.sign(r - 1), round: r }));
    const opener = createTlockTimelock({
      chain: drand.chain,
      beacons: { get },
      now: afterDeadline,
    });

    await expect(openPick(opener, sealed.ciphertext, pick)).rejects.toThrow();
    await expect(openPick(opener, sealed.ciphertext, pick)).resolves.toBe('away');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('produces different ciphertext each time, even for the same pick', async () => {
    const timelock = createTlockTimelock({ chain: drand.chain });
    const a = await sealPick(timelock, drand.chain, pick, deadline);
    const b = await sealPick(timelock, drand.chain, pick, deadline);

    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it('gives every side the same ciphertext length', async () => {
    const timelock = createTlockTimelock({ chain: drand.chain });
    const lengths = await Promise.all(
      (['home', 'draw', 'away'] as const).map(
        async (side) =>
          (await sealPick(timelock, drand.chain, { ...pick, side }, deadline)).ciphertext.length,
      ),
    );

    expect(new Set(lengths).size).toBe(1);
  });

  it('rejects a sealed pick copied into another player’s row', async () => {
    const sealed = await sealPick(
      createTlockTimelock({ chain: drand.chain }),
      drand.chain,
      pick,
      deadline,
    );
    const opener = createTlockTimelock({
      chain: drand.chain,
      beacons: drand.beaconsUpTo(round),
      now: afterDeadline,
    });
    const copycat = { ...pick, userId: '11111111-2222-4333-8444-555555555555' };

    await expect(openPick(opener, sealed.ciphertext, copycat)).rejects.toThrow(SealedPickError);
  });

  it('needs a beacon source to open', async () => {
    const sealed = await sealPick(
      createTlockTimelock({ chain: drand.chain }),
      drand.chain,
      pick,
      deadline,
    );
    const opener = createTlockTimelock({ chain: drand.chain, now: afterDeadline });

    await expect(opener.open(sealed.ciphertext)).rejects.toThrow('needs a beacon source');
  });

  it('refuses to open a pick sealed to another network', async () => {
    const sealed = await sealPick(createTlockTimelock(), QUICKNET, pick, deadline);
    const opener = createTlockTimelock({ chain: drand.chain, beacons: drand.beaconsUpTo(round) });

    await expect(opener.open(sealed.ciphertext)).rejects.toThrow('different drand network');
  });
});

describe('sealing to the real quicknet', () => {
  it('seals offline to the pinned chain and the deadline’s round', async () => {
    const sealed = await sealPick(createTlockTimelock(), QUICKNET, pick, deadline);

    expect(readSealedHeader(sealed.ciphertext)).toEqual({
      round: roundAt(QUICKNET, deadline),
      chainHash: QUICKNET.hash,
    });
  });
});

describe('checkSealedPick', () => {
  const timelock = createTlockTimelock({ chain: drand.chain });

  it('accepts a pick sealed to the deadline’s round', async () => {
    const { ciphertext } = await sealPick(timelock, drand.chain, pick, deadline);
    expect(checkSealedPick(drand.chain, ciphertext, deadline)).toBe(round);
  });

  it('refuses a pick sealed to an earlier round, which would open before kickoff', async () => {
    const ciphertext = await timelock.seal(round - 1, encodePick(pick));
    expect(() => checkSealedPick(drand.chain, ciphertext, deadline)).toThrow(/not the deadline/);
  });

  it('refuses a pick sealed to another network', async () => {
    const { ciphertext } = await sealPick(createTlockTimelock(), QUICKNET, pick, deadline);
    expect(() => checkSealedPick(drand.chain, ciphertext, deadline)).toThrow(/different drand/);
  });

  it.each([
    ['plain text', 'away'],
    [
      'armour around junk',
      '-----BEGIN AGE ENCRYPTED FILE-----\n!!!\n-----END AGE ENCRYPTED FILE-----',
    ],
    [
      'age without a tlock stanza',
      `-----BEGIN AGE ENCRYPTED FILE-----\n${btoa('age-encryption.org/v1\n-> X25519 abc\nbody\n--- mac\n')}\n-----END AGE ENCRYPTED FILE-----`,
    ],
  ])('refuses %s', (_, ciphertext) => {
    expect(() => checkSealedPick(drand.chain, ciphertext, deadline)).toThrow(SealedPickError);
  });
});
