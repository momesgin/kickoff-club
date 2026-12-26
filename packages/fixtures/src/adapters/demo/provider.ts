import type {
  FixturesProvider,
  ProviderMatch,
  ProviderSeason,
  ProviderTeam,
} from '../../provider.ts';

/** The 2026/27 Premier League clubs, by football-data.org's three-letter code. */
const CLUBS = [
  'ARS',
  'AVL',
  'BOU',
  'BRE',
  'BHA',
  'CHE',
  'COV',
  'CRY',
  'EVE',
  'FUL',
  'HUL',
  'IPS',
  'LEE',
  'LIV',
  'MCI',
  'MUN',
  'NEW',
  'NOT',
  'SUN',
  'TOT',
] as const;

/** The round that is open for picks. Every round before it is played. */
export const DEMO_OPEN_ROUND = 18;
const ROUNDS = (CLUBS.length - 1) * 2;
const DAY = 24 * 60 * 60 * 1000;

/** Kickoffs in a round, UTC, as days after its Saturday and the time: like a usual weekend. */
const SLOTS = [
  { day: 0, hour: 12, minute: 30 },
  { day: 0, hour: 15, minute: 0 },
  { day: 0, hour: 15, minute: 0 },
  { day: 0, hour: 15, minute: 0 },
  { day: 0, hour: 15, minute: 0 },
  { day: 0, hour: 17, minute: 30 },
  { day: 1, hour: 14, minute: 0 },
  { day: 1, hour: 14, minute: 0 },
  { day: 1, hour: 16, minute: 30 },
  { day: 2, hour: 20, minute: 0 },
] as const;

/** Goals a side: mostly 0 to 2, now and then more, like real scores. */
const GOALS = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4] as const;

export interface DemoProviderInput {
  /** The open round's first kickoff is at least two days after this. */
  readonly now: Date;
  /** The same seed gives the same scores. */
  readonly seed?: number;
}

/**
 * A made-up Premier League season for local demos and testing, with no API key (#579): every
 * club plays every other club home and away, the rounds before `DEMO_OPEN_ROUND` are played with
 * made-up scores, and the open round kicks off on the first Saturday at least two days from
 * `now`. The teams are the real clubs, so their colours and names come from our team list. Never
 * use it for the live database.
 */
export const createDemoProvider = ({ now, seed = 1 }: DemoProviderInput): FixturesProvider => {
  const season = demoSeason(now, seed);
  return {
    currentSeason: () => Promise.resolve(season),
    matchesBetween: (_code, from, to) =>
      Promise.resolve(
        season.matches.filter((match) => {
          const day = match.kickoffAt.toISOString().slice(0, 10);
          return day >= from && day <= to;
        }),
      ),
  };
};

const demoSeason = (now: Date, seed: number): ProviderSeason => {
  const teams: ProviderTeam[] = CLUBS.map((code) => ({
    externalId: `demo-${code}`,
    name: code,
    shortName: code,
    code,
  }));
  const openSaturday = firstSaturdayAfter(new Date(now.getTime() + 2 * DAY));
  const saturdayOf = (round: number) =>
    new Date(openSaturday.getTime() + (round - DEMO_OPEN_ROUND) * 7 * DAY);
  const random = randomFrom(seed);

  const matches: ProviderMatch[] = [];
  for (const [index, pairs] of roundRobin().entries()) {
    const round = index + 1;
    const saturday = saturdayOf(round);
    for (const [slot, [home, away]] of pairs.entries()) {
      const at = SLOTS[slot] ?? SLOTS[0];
      const kickoffAt = new Date(saturday.getTime() + at.day * DAY);
      kickoffAt.setUTCHours(at.hour, at.minute, 0, 0);
      const played = round < DEMO_OPEN_ROUND;
      // Drawn for every match, so the scores of played rounds don't depend on today's date.
      const score = { home: pick(GOALS, random()), away: pick(GOALS, random()) };
      matches.push({
        externalId: `demo-${String(round)}-${home}-${away}`,
        round,
        kickoffAt,
        status: played ? 'finished' : 'scheduled',
        homeTeamExternalId: `demo-${home}`,
        awayTeamExternalId: `demo-${away}`,
        homeTeamCode: home,
        awayTeamCode: away,
        score: played ? score : null,
      });
    }
  }

  const day = (date: Date) => date.toISOString().slice(0, 10);
  return {
    externalId: 'demo',
    startsOn: day(saturdayOf(1)),
    endsOn: day(new Date(saturdayOf(ROUNDS).getTime() + 3 * DAY)),
    teams,
    matches,
  };
};

/**
 * Every club against every other club, home in one half of the season and away in the other: the
 * circle method, with the home side swapped each round so no club is at home all the time.
 */
const roundRobin = (): [string, string][][] => {
  const clubs: string[] = [...CLUBS];
  const fixed = clubs[0] ?? '';
  let rest = clubs.slice(1);
  const firstHalf: [string, string][][] = [];
  for (let round = 0; round < clubs.length - 1; round += 1) {
    const line = [fixed, ...rest];
    const pairs: [string, string][] = [];
    for (let i = 0; i < line.length / 2; i += 1) {
      const a = line[i] ?? '';
      const b = line[line.length - 1 - i] ?? '';
      pairs.push((round + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    firstHalf.push(pairs);
    rest = [...rest.slice(-1), ...rest.slice(0, -1)];
  }
  const secondHalf = firstHalf.map((pairs) =>
    pairs.map(([home, away]): [string, string] => [away, home]),
  );
  return [...firstHalf, ...secondHalf];
};

const firstSaturdayAfter = (date: Date): Date => {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const daysToSaturday = (6 - day.getUTCDay() + 7) % 7;
  return new Date(day.getTime() + daysToSaturday * DAY);
};

const pick = <T>(list: readonly T[], roll: number): T => {
  const item = list[Math.floor(roll * list.length)] ?? list[0];
  if (item === undefined) throw new Error('Empty list.');
  return item;
};

/** A small seeded random number generator (mulberry32), so a seed always gives the same scores. */
const randomFrom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
