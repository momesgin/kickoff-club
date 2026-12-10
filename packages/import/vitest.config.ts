import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineConfig, mergeConfig } from 'vitest/config';

export default mergeConfig(sharedVitestConfig, defineConfig({}));
