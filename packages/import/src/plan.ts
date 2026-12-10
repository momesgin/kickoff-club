import type { Screenshot } from './screenshot.ts';

/** A team playing in the pool's season. */
export interface SeasonTeam {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly code: string;
}

/** A match of the pool's season. */
export interface SeasonMatch {
  readonly id: string;
  readonly roundNumber: number;
  readonly homeTeamId: string;
  readonly awayTeamId: string;
}

/** Someone already in the pool: a person or an imported placeholder. */
export interface PoolPlayer {
  readonly membershipId: string;
  readonly name: string;
}

export interface PlanInput {
  /** The pool's readings, in upload order. Only picks grids are used. */
  readonly readings: readonly { readonly id: string; readonly screenshot: Screenshot | null }[];
  readonly teams: readonly SeasonTeam[];
  readonly matches: readonly SeasonMatch[];
  readonly players: readonly PoolPlayer[];
  /**
   * Rounds that may take imported picks: past their deadline and counting for this pool. Picks
   * for any other round are never written, so an import can't set picks that should be sealed.
   */
  readonly importable: ReadonlySet<number>;
}

export type Side = 'home' | 'draw' | 'away';

export interface PlannedPick {
  /** The name as normalised: the key the admin's mapping uses. */
  readonly name: string;
  readonly matchId: string;
  readonly side: Side;
}

export interface PlannedRound {
  readonly number: number;
  /** Columns found among this round's fixtures, out of all columns in its screenshots. */
  readonly found: number;
  readonly columns: number;
  /** "Spurs v Man Utd": columns that matched no fixture. */
  readonly notFound: readonly string[];
  readonly screenshots: number;
  /** Why nothing from this round is saved, if so. */
  readonly skipped?: 'not-locked';
}

export interface PlannedName {
  readonly key: string;
  /** The name as first written. */
  readonly written: string;
  /** The pool member it most likely is, when exactly one fits. */
  readonly suggestion: string | null;
  readonly picks: number;
}

export interface ImportPlan {
  readonly rounds: readonly PlannedRound[];
  /** Picks grids none of whose columns matched a fixture. */
  readonly unplaced: number;
  readonly names: readonly PlannedName[];
  readonly picks: readonly PlannedPick[];
  /** Cells that couldn't be read: they count as missed picks. */
  readonly unreadable: number;
}

const words = (text: string) =>
  text
    .toLocaleLowerCase('en-GB')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, '')
    .split(/\s+/)
    .filter((word) => word !== '' && word !== 'fc' && word !== 'afc');

/** What people write for a club, by the words the fixtures feed uses. */
const NICKNAMES: Readonly<Record<string, string>> = {
  spurs: 'tottenham',
  wolves: 'wolverhampton',
  forest: 'nottingham forest',
  nottm: 'nottingham',
  palace: 'crystal palace',
  villa: 'aston villa',
  utd: 'united',
  man: 'manchester',
  saints: 'southampton',
  toffees: 'everton',
  gunners: 'arsenal',
  hammers: 'west ham',
  magpies: 'newcastle',
  bees: 'brentford',
  cherries: 'bournemouth',
  seagulls: 'brighton',
};

const expand = (text: string) => words(text).flatMap((word) => words(NICKNAMES[word] ?? word));

/**
 * The team a sheet means by a name like "Man Utd", "Spurs" or "Brighton": its words all appear
 * in one team's name or short name, or it is the team's three-letter code. Null when no team or
 * more than one fits.
 */
export const findTeam = (written: string, teams: readonly SeasonTeam[]): string | null => {
  const wanted = expand(written);
  if (wanted.length === 0) return null;
  const exact = teams.filter(
    (team) =>
      [team.name, team.shortName].some((name) => expand(name).join(' ') === wanted.join(' ')) ||
      team.code.toLocaleLowerCase('en-GB') === wanted.join(''),
  );
  if (exact.length === 1) return exact[0]?.id ?? null;
  const covering = teams.filter((team) => {
    const have = new Set([...expand(team.name), ...expand(team.shortName)]);
    return wanted.every((word) => have.has(word));
  });
  return covering.length === 1 ? (covering[0]?.id ?? null) : null;
};

/** A player's name as compared: case, accents, punctuation and spacing ignored. */
export const nameKey = (name: string) => words(name).join(' ');

const suggest = (key: string, players: readonly PoolPlayer[]): string | null => {
  const exact = players.filter((player) => nameKey(player.name) === key);
  if (exact.length === 1) return exact[0]?.membershipId ?? null;
  if (exact.length > 1) return null;
  // "Sal" for "Sal Toosi", or the other way round: same first name, and only one such player.
  const first = key.split(' ')[0];
  const sameFirst = players.filter((player) => nameKey(player.name).split(' ')[0] === first);
  return sameFirst.length === 1 ? (sameFirst[0]?.membershipId ?? null) : null;
};

const sideOf = { Home: 'home', Away: 'away', Draw: 'draw' } as const;

/**
 * Works out what an import would save: each picks grid placed in its round by its fixtures
 * (a home and away pair plays once a season, so the pair finds the match), each name with the
 * member it most likely is, and every readable pick. Later screenshots of the same round win
 * over earlier ones. Nothing is saved here; the admin confirms the names first.
 */
export const planImport = ({
  readings,
  teams,
  matches,
  players,
  importable,
}: PlanInput): ImportPlan => {
  const byPair = new Map(
    matches.map((match) => [`${match.homeTeamId}:${match.awayTeamId}`, match]),
  );
  const rounds = new Map<
    number,
    { found: number; columns: number; notFound: string[]; screenshots: number }
  >();
  const picks = new Map<string, PlannedPick>();
  const names = new Map<string, { written: string; picks: number }>();
  let unplaced = 0;
  let unreadable = 0;

  for (const { screenshot } of readings) {
    if (screenshot?.kind !== 'picks_grid') continue;
    const columns = screenshot.matches.map((column) => {
      const home = findTeam(column.home, teams);
      const away = findTeam(column.away, teams);
      return home && away ? (byPair.get(`${home}:${away}`) ?? null) : null;
    });
    const found = columns.filter((match) => match !== null);
    // The grid's round is the one most of its matches belong to.
    const counts = new Map<number, number>();
    for (const match of found) {
      counts.set(match.roundNumber, (counts.get(match.roundNumber) ?? 0) + 1);
    }
    const number = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
    if (number === undefined) {
      unplaced += 1;
      continue;
    }

    const round = rounds.get(number) ?? { found: 0, columns: 0, notFound: [], screenshots: 0 };
    round.screenshots += 1;
    round.columns = Math.max(round.columns, columns.length);
    round.found = Math.max(round.found, found.length);
    screenshot.matches.forEach((column, index) => {
      const label = `${column.home} v ${column.away}`;
      if (columns[index] === null && !round.notFound.includes(label)) round.notFound.push(label);
    });
    rounds.set(number, round);
    if (!importable.has(number)) continue;

    for (const row of screenshot.picks) {
      const key = nameKey(row.name);
      if (key === '') continue;
      const name = names.get(key) ?? { written: row.name.trim(), picks: 0 };
      names.set(key, name);
      row.cells.forEach((cell, index) => {
        const match = columns[index];
        if (!match) return;
        if (cell.pick === 'unreadable') {
          unreadable += 1;
          return;
        }
        const pickKey = `${key}:${match.id}`;
        if (cell.pick === 'blank') {
          // A later screenshot showing a blank takes back an earlier pick.
          picks.delete(pickKey);
          return;
        }
        picks.set(pickKey, { name: key, matchId: match.id, side: sideOf[cell.pick] });
      });
    }
  }

  for (const pick of picks.values()) {
    const name = names.get(pick.name);
    if (name) name.picks += 1;
  }

  return {
    rounds: [...rounds]
      .sort((a, b) => a[0] - b[0])
      .map(([number, round]) => ({
        number,
        ...round,
        ...(importable.has(number) ? {} : { skipped: 'not-locked' as const }),
      })),
    unplaced,
    names: [...names]
      .map(([key, name]) => ({ key, ...name, suggestion: suggest(key, players) }))
      .sort((a, b) => a.written.localeCompare(b.written, 'en-GB')),
    picks: [...picks.values()],
    unreadable,
  };
};
