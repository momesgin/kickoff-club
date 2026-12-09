/** Something went wrong talking to football-data.org. Never includes the API key. */
export class FootballDataError extends Error {
  /** HTTP status, when the API answered. */
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'FootballDataError';
    this.status = status;
  }
}

export interface FootballDataClientOptions {
  readonly apiKey: string;
  readonly baseUrl?: string;
  /** Requests allowed per rolling minute. The free plan allows 10. */
  readonly requestsPerMinute?: number;
  /** Attempts after the first for a rate-limited, failed or timed-out request. */
  readonly maxRetries?: number;
  /** Give up on one request after this long. */
  readonly timeoutMs?: number;
  // Seams for tests, so they run instantly and without a network.
  readonly fetch?: typeof fetch;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly now?: () => number;
}

export interface FootballDataClient {
  /** GETs a path such as `/competitions/PL/matches` and returns the parsed JSON body. */
  get(path: string, query?: Readonly<Record<string, string>>): Promise<unknown>;
}

const MINUTE = 60_000;

/**
 * A small HTTP client for football-data.org v4.
 *
 * - Spaces requests so there are never more than `requestsPerMinute` in any 60 seconds.
 * - Reads the API's own counter headers and waits for the reset when it says none are left.
 * - Retries 429s after the reset time, and 5xx, network errors and timeouts with exponential
 *   backoff (1 s, 2 s, 4 s). Other 4xx errors are our fault, so they fail at once.
 */
export const createFootballDataClient = ({
  apiKey,
  baseUrl = 'https://api.football-data.org/v4',
  requestsPerMinute = 10,
  maxRetries = 3,
  timeoutMs = 15_000,
  fetch: fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = Date.now,
}: FootballDataClientOptions): FootballDataClient => {
  const sent: number[] = [];
  let blockedUntil = 0;

  /** Waits until both our own window and the API's counter allow another request. */
  const waitForSlot = async () => {
    for (;;) {
      const time = now();
      while (sent.length > 0 && (sent[0] ?? 0) <= time - MINUTE) sent.shift();
      const windowOpensAt = sent.length < requestsPerMinute ? time : (sent[0] ?? time) + MINUTE;
      const waitUntil = Math.max(windowOpensAt, blockedUntil);
      if (waitUntil <= time) {
        sent.push(time);
        return;
      }
      await sleep(waitUntil - time);
    }
  };

  /** Seconds until the API resets its counter, from its header; a full minute if it's missing. */
  const resetMs = (headers: Headers) => {
    const seconds = Number(headers.get('X-RequestCounter-Reset'));
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : MINUTE;
  };

  const noteCounter = (headers: Headers) => {
    // The docs name it X-RequestsAvailable; the live API sends X-Requests-Available-Minute.
    const left = headers.get('X-Requests-Available-Minute') ?? headers.get('X-RequestsAvailable');
    if (left !== null && Number(left) <= 0) blockedUntil = now() + resetMs(headers);
  };

  return {
    async get(path, query = {}) {
      const url = new URL(`${baseUrl}${path}`);
      for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

      for (let attempt = 0; ; attempt += 1) {
        await waitForSlot();
        const retriesLeft = attempt < maxRetries;
        const backoff = 1000 * 2 ** attempt;

        let response: Response;
        try {
          response = await fetchImpl(url, {
            headers: { 'X-Auth-Token': apiKey },
            signal: AbortSignal.timeout(timeoutMs),
          });
        } catch (error) {
          if (!retriesLeft) {
            throw new FootballDataError(`${path}: no response (${describe(error)})`);
          }
          await sleep(backoff);
          continue;
        }

        noteCounter(response.headers);
        if (response.ok) return await response.json();

        if (response.status === 429 && retriesLeft) {
          blockedUntil = Math.max(blockedUntil, now() + resetMs(response.headers));
          continue;
        }
        if (response.status >= 500 && retriesLeft) {
          await sleep(backoff);
          continue;
        }
        throw new FootballDataError(
          `${path}: HTTP ${String(response.status)} ${await errorMessage(response)}`,
          response.status,
        );
      }
    },
  };
};

const describe = (error: unknown) => (error instanceof Error ? error.name : 'unknown error');

/** The API explains errors in a JSON `message`; fall back to the status text. */
async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown };
    if (typeof body.message === 'string') return body.message;
  } catch {
    // Not JSON: use the status text below.
  }
  return response.statusText;
}
