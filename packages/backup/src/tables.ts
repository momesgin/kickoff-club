/** The tables a season can't be rebuilt without. A dump that lacks one of them is not a backup. */
export const KEY_TABLES = [
  'public.users',
  'public.pools',
  'public.memberships',
  'public.picks',
  'public.results',
  'public.round_standings',
] as const;

/** Reads what `sql/tables.sql` prints: table name, number of rows and hash, split by `|`. */
const parseTables = (text: string): Map<string, string> =>
  new Map(
    text
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => {
        const [name = '', ...rest] = line.split('|');
        return [name, rest.join('|')] as const;
      }),
  );

export interface Comparison {
  readonly tables: number;
  /** One line per difference, with table names only, never what is in them. */
  readonly problems: readonly string[];
}

/** Compares every table of the restored copy with the database as it was when it was dumped. */
export const compareTables = (sourceText: string, restoredText: string): Comparison => {
  const source = parseTables(sourceText);
  const restored = parseTables(restoredText);
  const missing = KEY_TABLES.filter((name) => !source.has(name));
  const names = [...new Set([...source.keys(), ...restored.keys()])];
  return {
    tables: source.size,
    problems: [
      ...missing.map((name) => `${name} is not in the dump`),
      ...names
        .filter((name) => source.get(name) !== restored.get(name))
        .map((name) => `${name} is different after the restore`),
    ],
  };
};
