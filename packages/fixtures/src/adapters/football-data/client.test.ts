import { describe, expect, it, vi } from 'vitest';

import { createFootballDataClient, FootballDataError } from './client.ts';

/** A fake clock: `sleep` moves time forward instantly and records how long it waited. */
const fakeTime = () => {
  let time = 0;
  const waits: number[] = [];
  return {
    now: () => time,
    sleep: (ms: number) => {
      waits.push(ms);
      time += ms;
      return Promise.resolve();
    },
    waits,
  };
};

const ok = (headers: Record<string, string> = {}) => Response.json({ ok: true }, { headers });

describe('createFootballDataClient', () => {
  it('sends the API key in the X-Auth-Token header, with the query', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(ok());
    const client = createFootballDataClient({ apiKey: 'secret', fetch, ...fakeTime() });

    await expect(client.get('/competitions/PL/matches', { season: '2026' })).resolves.toEqual({
      ok: true,
    });

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url instanceof URL ? url.href : url).toBe(
      'https://api.football-data.org/v4/competitions/PL/matches?season=2026',
    );
    expect(new Headers(init?.headers).get('X-Auth-Token')).toBe('secret');
  });

  it('never sends more than the allowed requests in a minute', async () => {
    const clock = fakeTime();
    const sentAt: number[] = [];
    const fetch = vi.fn<typeof globalThis.fetch>(() => {
      sentAt.push(clock.now());
      return Promise.resolve(ok());
    });
    const client = createFootballDataClient({
      apiKey: 'k',
      fetch,
      requestsPerMinute: 2,
      ...clock,
    });

    for (let i = 0; i < 5; i += 1) await client.get('/x');

    expect(sentAt).toEqual([0, 0, 60_000, 60_000, 120_000]);
  });

  it('waits for the API’s reset when its counter says no requests are left', async () => {
    const clock = fakeTime();
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        ok({ 'X-Requests-Available-Minute': '0', 'X-RequestCounter-Reset': '23' }),
      )
      .mockResolvedValue(ok());
    const client = createFootballDataClient({ apiKey: 'k', fetch, ...clock });

    await client.get('/a');
    await client.get('/b');

    expect(clock.waits).toEqual([23_000]);
  });

  it('also reads the counter header under its documented name', async () => {
    const clock = fakeTime();
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(ok({ 'X-RequestsAvailable': '0' }))
      .mockResolvedValue(ok());
    const client = createFootballDataClient({ apiKey: 'k', fetch, ...clock });

    await client.get('/a');
    await client.get('/b');

    // No reset header: wait a full minute to be safe.
    expect(clock.waits).toEqual([60_000]);
  });

  it('retries a 429 after the reset time', async () => {
    const clock = fakeTime();
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        Response.json(
          { message: 'slow down' },
          {
            status: 429,
            headers: { 'X-RequestCounter-Reset': '10' },
          },
        ),
      )
      .mockResolvedValue(ok());
    const client = createFootballDataClient({ apiKey: 'k', fetch, ...clock });

    await expect(client.get('/a')).resolves.toEqual({ ok: true });
    expect(clock.waits).toEqual([10_000]);
  });

  it('retries server errors and network failures with growing waits', async () => {
    const clock = fakeTime();
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response('down', { status: 503 }))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValue(ok());
    const client = createFootballDataClient({ apiKey: 'k', fetch, ...clock });

    await expect(client.get('/a')).resolves.toEqual({ ok: true });
    expect(clock.waits).toEqual([1000, 2000]);
  });

  it('gives up after the last retry and says why, without the key', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(() =>
        Promise.resolve(new Response('down', { status: 502, statusText: 'Bad Gateway' })),
      );
    const client = createFootballDataClient({
      apiKey: 'secret',
      fetch,
      maxRetries: 2,
      ...fakeTime(),
    });

    const error = await client.get('/a').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(FootballDataError);
    expect(error).toMatchObject({ status: 502, message: '/a: HTTP 502 Bad Gateway' });
    expect(String(error)).not.toContain('secret');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('gives up on a network failure after the last retry', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError('fetch failed'));
    const client = createFootballDataClient({ apiKey: 'k', fetch, maxRetries: 1, ...fakeTime() });

    await expect(client.get('/a')).rejects.toThrow('/a: no response (TypeError)');
  });

  it('fails at once on a client error, with the API’s message', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ message: 'Your API token is invalid.' }, { status: 403 }));
    const client = createFootballDataClient({ apiKey: 'k', fetch, ...fakeTime() });

    await expect(client.get('/a')).rejects.toThrow('/a: HTTP 403 Your API token is invalid.');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not retry a 429 forever', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(() =>
        Promise.resolve(new Response('no', { status: 429, statusText: 'Too Many Requests' })),
      );
    const client = createFootballDataClient({ apiKey: 'k', fetch, maxRetries: 1, ...fakeTime() });

    await expect(client.get('/a')).rejects.toMatchObject({ status: 429 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
