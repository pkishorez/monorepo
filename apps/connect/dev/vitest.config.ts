import { defineConfig } from 'vitest/config';
import { source } from '../../../vitest.shared.ts';

const IN_A_PAGE = ['tests/seams/hub-kit/handshake.test.ts'];

export default defineConfig({
  ...source,
  test: {
    fileParallelism: false,
    testTimeout: 240_000,
    hookTimeout: 120_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: [...IN_A_PAGE, 'tests/real/**'],
        },
      },
      {
        extends: true,
        test: { name: 'dom', include: IN_A_PAGE, environment: 'jsdom' },
      },
    ],
  },
});
