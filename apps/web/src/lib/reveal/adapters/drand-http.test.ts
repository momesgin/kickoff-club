// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createDrandHttpBeacons } from './drand-http.ts';

const beacon = { round: 42, randomness: 'ab12', signature: 'cd34' };

const fakeFetch = (answers: Record<string, () => Response>) => {
  const calls: string[] = [];
  const fetch = (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : input.toString();
    calls.push(url);
    const answer = Object.entries(answers).find(([prefix]) => url.startsWith(prefix))?.[1];
    return answer ? Promise.resolve(answer()) : Promise.reject(new TypeError('offline'));
  };
  return { calls, fetch };
};

describe('createDrandHttpBeacons', () => {
  it('fetches a round once and reuses it for every pick', async () => {
    const { calls, fetch } = fakeFetch({ 'https://a': () => Response.json(beacon) });
    const beacons = createDrandHttpBeacons({ chainHash: 'abc', relays: ['https://a'], fetch });

    expect(await beacons.get(42)).toEqual(beacon);
    expect(await beacons.get(42)).toEqual(beacon);
    expect(calls).toEqual(['https://a/abc/public/42']);
  });

  it('falls back to the next relay when one is down, wrong or garbled', async () => {
    const { calls, fetch } = fakeFetch({
      'https://down': () => new Response(null, { status: 503 }),
      'https://wrong': () => Response.json({ ...beacon, round: 41 }),
      'https://garbled': () => Response.json({ round: 42, signature: 'not hex!' }),
      'https://good': () => Response.json(beacon),
    });
    const beacons = createDrandHttpBeacons({
      chainHash: 'abc',
      relays: ['https://down', 'https://wrong', 'https://garbled', 'https://good'],
      fetch,
    });

    expect(await beacons.get(42)).toEqual(beacon);
    expect(calls).toHaveLength(4);
  });

  it('fails when no relay answers, and tries again next time', async () => {
    let up = false;
    const { calls, fetch } = fakeFetch({
      'https://a': () => (up ? Response.json(beacon) : new Response(null, { status: 404 })),
    });
    const beacons = createDrandHttpBeacons({
      chainHash: 'abc',
      relays: ['https://a', 'https://b'],
      fetch,
    });

    await expect(beacons.get(42)).rejects.toThrow(
      'No drand relay gave round 42 (https://a: HTTP 404; https://b: TypeError)',
    );
    up = true;
    expect(await beacons.get(42)).toEqual(beacon);
    expect(calls).toHaveLength(3);
  });
});
