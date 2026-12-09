import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineConfig, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  // defineConfig, not defineProject: coverage settings are only allowed at the root config.
  defineConfig({
    test: {
      // The sync tests boot PGlite, a whole Postgres in WebAssembly, which can be slow on CI.
      hookTimeout: 30_000,
      testTimeout: 30_000,
    },
  }),
);
