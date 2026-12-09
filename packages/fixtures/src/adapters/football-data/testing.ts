import { readFileSync } from 'node:fs';

/** A recorded response body from `recordings/`. */
export const recording = (name: 'competition' | 'teams' | 'matches'): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`recordings/${name}.json`, import.meta.url), 'utf8')) as Record<
    string,
    unknown
  >;

/** A `fetch` that answers the three season requests from recordings (or the given bodies). */
export const replayFetch = (
  bodies: Partial<Record<'competition' | 'teams' | 'matches', unknown>> = {},
): typeof fetch => {
  const replay = (input: string | URL | Request) => {
    const path = new URL(input instanceof Request ? input.url : input).pathname;
    const name = path.endsWith('/teams')
      ? 'teams'
      : path.endsWith('/matches')
        ? 'matches'
        : 'competition';
    return Promise.resolve(Response.json(bodies[name] ?? recording(name)));
  };
  return replay;
};
