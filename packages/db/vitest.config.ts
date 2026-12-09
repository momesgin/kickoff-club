import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineProject, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  defineProject({
    test: {
      // PGlite boots a whole Postgres in WebAssembly, which can take a few seconds on CI.
      hookTimeout: 30_000,
    },
  }),
);
