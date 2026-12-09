import { defineConfig } from 'vitest/config';

/**
 * Settings every workspace shares. Each package's `vitest.config.ts` merges this
 * with its own options, so coverage rules live in one place.
 */
export const sharedVitestConfig = defineConfig({
  test: {
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,spec,stories}.{ts,tsx}', 'src/**/index.ts', 'src/scripts/**'],
      reporter: ['text', 'json-summary', 'lcov'],
    },
  },
});
