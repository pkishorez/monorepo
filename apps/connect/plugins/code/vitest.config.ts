import { defineConfig } from 'vitest/config';
import { source } from '../../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: {
    projects: [
      { extends: true, test: { name: 'node', include: ['src/**/*.test.ts'] } },
    ],
  },
});
