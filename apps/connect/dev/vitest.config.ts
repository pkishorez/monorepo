import { defineConfig } from 'vitest/config';
import { source } from '../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: {
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 240_000,
    hookTimeout: 120_000,
  },
});
