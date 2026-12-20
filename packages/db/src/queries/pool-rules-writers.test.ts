import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPETITION_LEAGUE_RULES } from './competition-leagues.ts';

const repo = join(import.meta.dirname, '../../../..');

/** Every source file under a folder, without tests, stories or build output. */
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return ['node_modules', 'coverage', 'dist', '.next'].includes(entry.name)
        ? []
        : sources(path);
    }
    return /\.tsx?$/.test(entry.name) && !/\.(test|stories)\.tsx?$/.test(entry.name) ? [path] : [];
  });

const writers = [
  ...sources(join(repo, 'packages')),
  ...sources(join(repo, 'apps/web/src')),
  ...sources(join(repo, 'scripts')),
]
  .filter((path) => /insert\((schema\.)?poolRules\)/.test(readFileSync(path, 'utf8')))
  .map((path) => relative(repo, path))
  .sort();

describe('pool rules writers (#470)', () => {
  it('knows every place that makes a league’s rules', () => {
    // A new place that inserts pool_rules has to be added here, and has to write score picks.
    expect(writers).toEqual([
      'packages/db/src/queries/competition-leagues.ts',
      'packages/db/src/queries/create-pool.ts',
      'packages/db/src/queries/next-season.ts',
      'packages/db/src/queries/seed-pool.ts',
      'packages/db/src/testing/fixtures.ts',
    ]);
  });

  it('writes score picks in every place a league is made in the app', () => {
    for (const path of [
      'packages/db/src/queries/create-pool.ts',
      'packages/db/src/queries/next-season.ts',
    ]) {
      expect(readFileSync(join(repo, path), 'utf8'), path).toContain("pickStyle: 'score'");
    }
    expect(COMPETITION_LEAGUE_RULES.pickStyle).toBe('score');
  });
});
