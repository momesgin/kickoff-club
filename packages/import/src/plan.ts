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
  /**
   * The pick that scores under the pool's pick style, from our results. Null until the match is
   * finished, and for a cancelled match.
   */
  readonly winner: Side | null;
}

/** Someone already in the pool: a person or a placeholder. */
export interface PoolPlayer {
  readonly membershipId: string;
  readonly name: string;
}

export interface PlanInput {
  /** The pool's readings, in upload order: standings tables and picks grids. */
  readonly readings: readonly { readonly id: string; readonly screenshot: Screenshot | null }[];
  readonly teams: readonly SeasonTeam[];
  readonly matches: readonly SeasonMatch[];
  readonly players: readonly PoolPlayer[];
  /**
   * The pool's first counted round. Picks before it become starting points; the app counts the
   * rest itself, so picks grids from it on are left out.
   */
  readonly firstRound: number;
  readonly scoring: {
    readonly pointsPerCorrectPick: number;
    readonly missedPickPoints: number;
  };
}

export type Side = 'home' | 'draw' | 'away';

export interface PlannedRound {
  readonly number: number;
  /** Columns found among this round's fixtures, out of all columns in its screenshots. */
  readonly found: number;
  readonly columns: number;
  /** "Spurs v Man Utd": columns that matched no fixture. */
  readonly notFound: readonly string[];
  readonly screenshots: number;
  /** Why this round adds no starting points, if so: the app counts it. */
  readonly skipped?: 'counted-in-app';
}

export interface PlannedName {
  readonly key: string;
  /** The name as first written. */
  readonly written: string;
  /** The pool member it most likely is, when exactly one fits. */
  readonly suggestion: string | null;
  /** Starting points: from the table, or added up from the picks grids. */
  readonly points: number;
  /** Correct picks found in the picks grids, or null when the points come from a table. */
  readonly correct: number | null;
}

export interface ImportPlan {
  /** Where the points come from: a standings table wins over picks grids. */
  readonly source: 'table' | 'picks' | 'none';
  readonly rounds: readonly PlannedRound[];
  /** Picks grids none of whose columns matched a fixture. */
  readonly unplaced: number;
  /** Picks grids left out because a table gives the points. */
  readonly gridsSetAside: number;
  readonly names: readonly PlannedName[];
  /** Cells that couldn't be read: they count as missed picks. */
  readonly unreadable: number;
  /** Picks for matches with no result yet: they add no points. */
  readonly noResult: number;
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

/** The member a name most likely is: one exact match, or else one with the same first name. */
const suggest = (
  key: string,
  players: readonly PoolPlayer[],
): { readonly membershipId: string; readonly exact: boolean } | null => {
  const exact = players.filter((player) => nameKey(player.name) === key);
  if (exact.length === 1 && exact[0]) return { membershipId: exact[0].membershipId, exact: true };
  if (exact.length > 1) return null;
  // "Sal" for "Sal Toosi", or the other way round: same first name, and only one such player.
  const first = key.split(' ')[0];
  const sameFirst = players.filter((player) => nameKey(player.name).split(' ')[0] === first);
  return sameFirst.length === 1 && sameFirst[0]
    ? { membershipId: sameFirst[0].membershipId, exact: false }
    : null;
};

/**
 * Each name's suggested member, with no member suggested twice: when two names fit the same
 * member, the exact one keeps it, and if none or both are exact, neither does.
 */
const suggestAll = (keys: readonly string[], players: readonly PoolPlayer[]) => {
  const found = new Map(keys.map((key) => [key, suggest(key, players)]));
  const byMember = new Map<string, string[]>();
  for (const [key, suggestion] of found) {
    if (suggestion) {
      byMember.set(suggestion.membershipId, [
        ...(byMember.get(suggestion.membershipId) ?? []),
        key,
      ]);
    }
  }
  const result = new Map<string, string | null>();
  for (const [key, suggestion] of found) {
    if (!suggestion) {
      result.set(key, null);
      continue;
    }
    const rivals = byMember.get(suggestion.membershipId) ?? [];
    const exact = rivals.filter((rival) => found.get(rival)?.exact);
    const keeps = rivals.length === 1 || (exact.length === 1 && exact[0] === key);
    result.set(key, keeps ? suggestion.membershipId : null);
  }
  return result;
};

const sideOf = { Home: 'home', Away: 'away', Draw: 'draw' } as const;

type Cell = Side | 'blank' | 'unreadable';

/**
 * Works out the starting points an import would give (#444). A standings table gives each name
 * its points as written; when there are several tables (one split over two screenshots, or a
 * newer one), a later table wins for the names on it. Without a table, the picks grids are added
 * up: each grid is placed in its round by its fixtures (a home and away pair plays once a
 * season, so the pair finds the match), and only rounds before the pool's first counted round
 * count. A pick is correct when it matches our result for the match (from the fixtures feed,
 * read with the pool's pick style), never the sheet's green cells, which only flag misreads. A
 * blank or unreadable cell gets the pool's missed-pick points once the match is finished. Later
 * screenshots of the same round win over earlier ones. Nothing is saved here.
 */
export const planImport = ({
  readings,
  teams,
  matches,
  players,
  firstRound,
  scoring,
}: PlanInput): ImportPlan => {
  const tables = readings.flatMap(({ screenshot }) =>
    screenshot?.kind === 'standings' ? [screenshot] : [],
  );
  const grids = readings.flatMap(({ screenshot }) =>
    screenshot?.kind === 'picks_grid' ? [screenshot] : [],
  );

  if (tables.length > 0) {
    const names = new Map<string, { written: string; points: number }>();
    for (const table of tables) {
      for (const row of table.standings) {
        const key = nameKey(row.name);
        if (key === '') continue;
        names.set(key, {
          written: names.get(key)?.written ?? row.name.trim(),
          points: Math.max(0, row.points),
        });
      }
    }
    const suggestions = suggestAll([...names.keys()], players);
    return {
      source: 'table',
      rounds: [],
      unplaced: 0,
      gridsSetAside: grids.length,
      names: [...names]
        .map(([key, name]) => ({
          key,
          ...name,
          correct: null,
          suggestion: suggestions.get(key) ?? null,
        }))
        .sort((a, b) => a.written.localeCompare(b.written, 'en-GB')),
      unreadable: 0,
      noResult: 0,
    };
  }

  const byPair = new Map(
    matches.map((match) => [`${match.homeTeamId}:${match.awayTeamId}`, match]),
  );
  const rounds = new Map<
    number,
    { found: number; columns: number; notFound: string[]; screenshots: number }
  >();
  const cells = new Map<string, { name: string; match: SeasonMatch; cell: Cell }>();
  const written = new Map<string, string>();
  let unplaced = 0;

  for (const screenshot of grids) {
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
    if (number >= firstRound) continue;

    for (const row of screenshot.picks) {
      const key = nameKey(row.name);
      if (key === '') continue;
      if (!written.has(key)) written.set(key, row.name.trim());
      row.cells.forEach((cell, index) => {
        const match = columns[index];
        // A later screenshot of the same match takes over, a blank cell included.
        if (match) {
          cells.set(`${key}:${match.id}`, {
            name: key,
            match,
            cell:
              cell.pick === 'blank' || cell.pick === 'unreadable' ? cell.pick : sideOf[cell.pick],
          });
        }
      });
    }
  }

  const totals = new Map([...written.keys()].map((key) => [key, { points: 0, correct: 0 }]));
  let unreadable = 0;
  let noResult = 0;
  for (const { name, match, cell } of cells.values()) {
    const total = totals.get(name);
    if (!total) continue;
    if (cell === 'unreadable') unreadable += 1;
    if (match.winner === null) {
      if (cell !== 'blank' && cell !== 'unreadable') noResult += 1;
    } else if (cell === match.winner) {
      total.points += scoring.pointsPerCorrectPick;
      total.correct += 1;
    } else if (cell === 'blank' || cell === 'unreadable') {
      total.points += scoring.missedPickPoints;
    }
  }

  const suggestions = suggestAll([...written.keys()], players);
  return {
    source: written.size > 0 ? 'picks' : 'none',
    rounds: [...rounds]
      .sort((a, b) => a[0] - b[0])
      .map(([number, round]) => ({
        number,
        ...round,
        ...(number >= firstRound ? { skipped: 'counted-in-app' as const } : {}),
      })),
    unplaced,
    gridsSetAside: 0,
    names: [...written]
      .map(([key, name]) => ({
        key,
        written: name,
        points: totals.get(key)?.points ?? 0,
        correct: totals.get(key)?.correct ?? 0,
        suggestion: suggestions.get(key) ?? null,
      }))
      .sort((a, b) => a.written.localeCompare(b.written, 'en-GB')),
    unreadable,
    noResult,
  };
};
