import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineProject, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  defineProject({
    // The templates are React components; Vite compiles their JSX for the tests.
    oxc: { jsx: { runtime: 'automatic' } },
  }),
);
