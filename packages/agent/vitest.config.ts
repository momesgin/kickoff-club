import { sharedVitestConfig } from '@kickoff/config/vitest';
import { defineProject, mergeConfig } from 'vitest/config';

export default mergeConfig(sharedVitestConfig, defineProject({}));
