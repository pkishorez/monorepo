import { defineConfig, mergeConfig } from 'vitest/config';
import vite from './vite.config.ts';
import { source } from '../../vitest.shared.ts';

export default mergeConfig(
  vite,
  defineConfig({
    ...source,
    test: { testTimeout: 15_000, maxWorkers: 4 },
  }),
);
