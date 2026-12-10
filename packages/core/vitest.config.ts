import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineConfig, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  // defineConfig, not defineProject: coverage settings are only allowed at the root config.
  defineConfig({
    test: {
      coverage: {
        thresholds: {
          // The workspace target from CLAUDE.md.
          lines: 80,
          // Scoring decides who wins the pot, so every branch is tested.
          'src/scoring/**': { lines: 100, branches: 100, functions: 100, statements: 100 },
          // Deadlines decide when picks lock: every line is tested.
          'src/deadlines/**': { lines: 100, functions: 100, statements: 100 },
          // Standings decide the table: every line is tested.
          'src/standings/**': { lines: 100, functions: 100, statements: 100 },
        },
      },
    },
  }),
);
