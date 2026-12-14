import type { TestPoolPicks, TestPoolRound } from '../queries/test-pool.ts';
import type { Side } from '@kickoff/core';

/** What the CSV import should read from a file: the same shape the reader returns (#45). */
export interface ExpectedSheet {
  readonly kind: 'picks';
  readonly matches: readonly { readonly home: string; readonly away: string }[];
  readonly players: readonly { readonly name: string; readonly picks: readonly string[] }[];
  readonly doubts: readonly string[];
}

export interface TestCsvFile {
  readonly name: string;
  readonly csv: string;
  readonly expected: ExpectedSheet;
}

const quote = (cell: string) =>
  [',', '"', '\n'].some((char) => cell.includes(char)) ? `"${cell.replaceAll('"', '""')}"` : cell;
const toCsv = (rows: readonly (readonly string[])[]) =>
  `${rows.map((row) => row.map(quote).join(',')).join('\n')}\n`;

const letter: Readonly<Record<Side, string>> = { home: 'H', draw: 'D', away: 'A' };

/**
 * A pool's last played weeks as CSV files in three layouts leagues use, each with the answer the
 * import should give (#349): a row per player, a row per pick, and players across the top.
 */
export const testPoolCsvFiles = (data: TestPoolPicks, weeks = 2): TestCsvFile[] => {
  const recent: readonly TestPoolRound[] = data.rounds.slice(-weeks);
  const games = recent.flatMap((round) =>
    round.matches.map((match) => ({ ...match, week: round.number })),
  );
  if (games.length === 0) return [];
  const pickOf = (player: { readonly picks: ReadonlyMap<string, Side> }, matchId: string) =>
    player.picks.get(matchId);
  type Player = TestPoolPicks['players'][number];
  const expected = (
    named: (game: (typeof games)[number]) => [string, string],
    players: readonly Player[] = data.players,
  ) => ({
    kind: 'picks' as const,
    matches: games.map((game) => {
      const [home, away] = named(game);
      return { home, away };
    }),
    players: players.map((player) => ({
      name: player.name,
      picks: games.map((game) => {
        const side = pickOf(player, game.id);
        return side ? letter[side] : '-';
      }),
    })),
    doubts: [],
  });
  const byName = (game: (typeof games)[number]): [string, string] => [
    game.home.name,
    game.away.name,
  ];
  const byCode = (game: (typeof games)[number]): [string, string] => [
    game.home.code,
    game.away.code,
  ];

  const word: Readonly<Record<Side, string>> = { home: 'Home', draw: 'Draw', away: 'Away' };
  const grid = toCsv([
    ['Name', ...games.map((game) => `${game.home.name} v ${game.away.name}`)],
    ...data.players.map((player) => [
      player.name,
      ...games.map((game) => {
        const side = pickOf(player, game.id);
        return side ? word[side] : '';
      }),
    ]),
  ]);

  const rowsPerPick = toCsv([
    ['week', 'player', 'match', 'pick'],
    ...games.flatMap((game) =>
      data.players.flatMap((player) => {
        const side = pickOf(player, game.id);
        if (!side) return [];
        const pick = side === 'home' ? game.home.name : side === 'away' ? game.away.name : 'Draw';
        return [[String(game.week), player.name, `${game.home.name} - ${game.away.name}`, pick]];
      }),
    ),
  ]);

  // A row per pick only names players who picked something, in the order they first appear.
  const seen = games.flatMap((game) => data.players.filter((player) => pickOf(player, game.id)));
  const pickers = [...new Set(seen)];

  const oneXTwo: Readonly<Record<Side, string>> = { home: '1', draw: 'X', away: '2' };
  const across = toCsv([
    ['Match', ...data.players.map((player) => player.name)],
    ...games.map((game) => [
      `${game.home.code}-${game.away.code}`,
      ...data.players.map((player) => {
        const side = pickOf(player, game.id);
        return side ? oneXTwo[side] : '';
      }),
    ]),
  ]);

  return [
    { name: 'row-per-player', csv: grid, expected: expected(byName) },
    { name: 'row-per-pick', csv: rowsPerPick, expected: expected(byName, pickers) },
    { name: 'players-across', csv: across, expected: expected(byCode) },
  ];
};
