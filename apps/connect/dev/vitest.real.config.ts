import { defineConfig } from 'vitest/config';
import { source } from '../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: {
    include: ['tests/real/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
