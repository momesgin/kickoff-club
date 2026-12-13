import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineProject, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  // The tests boot PGlite, a whole Postgres in WebAssembly, which can be slow on a busy CI runner.
  defineProject({ test: { hookTimeout: 30_000, testTimeout: 30_000 } }),
);
