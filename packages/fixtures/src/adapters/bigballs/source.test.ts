import { describe, expect, it, vi } from 'vitest';

import { BigBallsError, createBigBallsSource } from './source.ts';

// Shaped like a real answer during Newcastle v Man City, Dec 26 2026, trimmed to what we read.
const newcastle = {
  id: 'a2c99ecc-e216-41d7-9065-5acf9c73900a',
  league: 'EPL',
  home: { name: 'Newcastle United', short_name: 'NEW' },
  away: { name: 'Manchester City', short_name: 'MNC' },
  kickoff_utc: '2026-12-26T20:00:00.000Z',
  status: 'live',
  score: { home: 1, away: 2 },
};

const answer = (data: unknown[]) => Response.json({ data });

const source = (fetch: typeof globalThis.fetch) =>
  createBigBallsSource({ apiKey: 'secret', fetch, sleep: () => Promise.resolve() });

describe('createBigBallsSource', () => {
  it('asks for the league’s live matches with the key as a bearer token', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(answer([newcastle]));

    await expect(source(fetch).live('PL')).resolves.toEqual([
      {
        kickoffAt: new Date('2026-12-26T20:00:00Z'),
        homeTeamName: 'Newcastle United',
        awayTeamName: 'Manchester City',
        score: { home: 1, away: 2 },
      },
    ]);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url instanceof URL ? url.href : url).toBe(
      'https://api.bigballsdata.com/v1/matches?league=epl&status=live',
    );
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer secret');
  });

  it('asks for the matches of a day that have finished', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(answer([{ ...newcastle, status: 'finished' }]));

    await expect(source(fetch).finished('PL', '2026-12-26')).resolves.toHaveLength(1);
    const [url] = fetch.mock.calls[0] ?? [];
    expect(url instanceof URL ? url.href : url).toBe(
      'https://api.bigballsdata.com/v1/matches?league=epl&status=finished&date=2026-12-26',
    );
  });

  it('keeps a live match that has no score yet (#737)', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(answer([{ ...newcastle, score: null }]));

    await expect(source(fetch).live('PL')).resolves.toMatchObject([{ score: null }]);
  });

  it('skips matches with another status or an unexpected shape', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(
        answer([
          { ...newcastle, status: 'scheduled' },
          { ...newcastle, score: { value: { home: 1, away: 2 } } },
          { ...newcastle, home: 'Newcastle United' },
          newcastle,
        ]),
      );

    await expect(source(fetch).live('PL')).resolves.toHaveLength(1);
  });

  it('asks nothing for a competition it doesn’t cover', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();

    await expect(source(fetch).live('BL1')).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tries once more after a 503 or no answer', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(answer([newcastle]))
      .mockRejectedValueOnce(new TypeError('network'))
      .mockResolvedValueOnce(answer([newcastle]));
    const live = source(fetch);

    await expect(live.live('PL')).resolves.toHaveLength(1);
    await expect(live.live('PL')).resolves.toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('fails after a second 5xx, or at once on a 4xx, without the key', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(new Response('no', { status: 401 }));
    const live = source(fetch);

    const failed = await live.live('PL').catch((error: unknown) => error);
    expect(failed).toBeInstanceOf(BigBallsError);
    expect(String(failed)).not.toContain('secret');
    await expect(live.live('PL')).rejects.toMatchObject({ status: 401 });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('fails on an answer it can’t read', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ matches: [] }));

    await expect(source(fetch).live('PL')).rejects.toBeInstanceOf(BigBallsError);
  });
});
