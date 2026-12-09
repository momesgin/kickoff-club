import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineConfig, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  // defineConfig, not defineProject: coverage settings are only allowed at the root config.
  defineConfig({
    test: {
      // PGlite boots a whole Postgres in WebAssembly, which can take a few seconds on CI, and
      // longer while other workspaces' tests (such as the browser story tests) share the CPU.
      // Some tests boot their own instance, so they get the same allowance as hooks.
      hookTimeout: 30_000,
      testTimeout: 30_000,
      coverage: {
        // Table declarations and test helpers hold no logic of their own; the constraint and
        // query tests exercise them.
        exclude: ['src/schema/**', 'src/testing/**'],
      },
    },
  }),
);
