import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineConfig, mergeConfig } from 'vitest/config';

export default mergeConfig(
  sharedVitestConfig,
  defineConfig({
    // Next.js compiles JSX itself (tsconfig says "preserve"); tests need Vite to do it instead.
    oxc: { jsx: { runtime: 'automatic' } },
    test: {
      // Component tests need a DOM; plain logic tests opt out with a `@vitest-environment node`
      // comment at the top of the file.
      environment: 'jsdom',
      // Some suites boot PGlite (a whole Postgres in WebAssembly) in `beforeAll`. Like in
      // packages/db, that can take well over the default 10 s on CI while other workspaces share
      // the CPU.
      hookTimeout: 30_000,
      coverage: {
        // Next.js special files (layout, page, error...) are wiring, checked by the build and,
        // later, by end-to-end tests (#52).
        exclude: ['src/app/**'],
      },
    },
  }),
);
