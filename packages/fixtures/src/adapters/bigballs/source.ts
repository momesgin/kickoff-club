import { z } from 'zod';

import type { LiveScore, LiveScoresSource } from '../../live-scores.ts';

/** Something went wrong talking to Big Balls. Never includes the API key. */
export class BigBallsError extends Error {
  /** HTTP status, when the API answered. */
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'BigBallsError';
    this.status = status;
  }
}

export interface BigBallsSourceOptions {
  readonly apiKey: string;
  readonly baseUrl?: string;
  /** Give up on one request after this long. */
  readonly timeoutMs?: number;
  // Seams for tests, so they run instantly and without a network.
  readonly fetch?: typeof fetch;
  readonly sleep?: (ms: number) => Promise<void>;
}

type Status = 'live' | 'finished';

/** Our competition codes (football-data.org's) to Big Balls' league names. */
const LEAGUES: Readonly<Record<string, string>> = { PL: 'epl' };

/** How long to wait before the one retry. Its server sometimes answers 503 for a few seconds. */
const RETRY_MS = 2000;

/**
 * Live scores from Big Balls Sports Data (bigballsdata.com). The free plan allows 1,000 requests
 * a day and 100 a minute. One request per call; one retry after a 5xx or no answer.
 */
export const createBigBallsSource = ({
  apiKey,
  baseUrl = 'https://api.bigballsdata.com/v1',
  timeoutMs = 10_000,
  fetch: fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}: BigBallsSourceOptions): LiveScoresSource => {
  const matches = async (competitionCode: string, status: Status, day?: string) => {
    const league = LEAGUES[competitionCode];
    if (league === undefined) return [];
    const url = new URL(`${baseUrl}/matches`);
    url.searchParams.set('league', league);
    url.searchParams.set('status', status);
    if (day !== undefined) url.searchParams.set('date', day);
    const body = await get(url);
    const parsed = responseSchema.safeParse(body);
    if (!parsed.success) {
      throw new BigBallsError(`/matches: unexpected response\n${z.prettifyError(parsed.error)}`);
    }
    return parsed.data.data.flatMap((entry) => toLiveScore(entry, status));
  };

  const get = async (url: URL): Promise<unknown> => {
    for (let attempt = 0; ; attempt += 1) {
      const retry = attempt === 0;
      let response: Response;
      try {
        response = await fetchImpl(url, {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (retry) {
          await sleep(RETRY_MS);
          continue;
        }
        throw new BigBallsError(`/matches: no response (${describe(error)})`);
      }
      if (response.ok) return await response.json();
      if (response.status >= 500 && retry) {
        await sleep(RETRY_MS);
        continue;
      }
      throw new BigBallsError(`/matches: HTTP ${String(response.status)}`, response.status);
    }
  };

  return {
    live: (competitionCode) => matches(competitionCode, 'live'),
    finished: (competitionCode, day) => matches(competitionCode, 'finished', day),
  };
};

const goals = z.number().int().nonnegative();

// Only the fields we use. A match that doesn't fit is skipped, not guessed at: the fixtures
// provider's own score is used for it.
const matchSchema = z.object({
  kickoff_utc: z.iso.datetime(),
  status: z.string(),
  home: z.object({ name: z.string().min(1) }),
  away: z.object({ name: z.string().min(1) }),
  score: z.object({ home: goals, away: goals }).nullable(),
});

const responseSchema = z.object({ data: z.array(z.unknown()) });

const toLiveScore = (entry: unknown, status: Status): LiveScore[] => {
  const match = matchSchema.safeParse(entry);
  // The status filter is the API's; check it, so an old or odd entry never gives a score.
  if (!match.success || match.data.status !== status) return [];
  return [
    {
      kickoffAt: new Date(match.data.kickoff_utc),
      homeTeamName: match.data.home.name,
      awayTeamName: match.data.away.name,
      score: match.data.score,
    },
  ];
};

const describe = (error: unknown) => (error instanceof Error ? error.name : 'unknown error');
