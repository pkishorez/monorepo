import { defineConfig } from 'vitest/config';
import { source } from '../../vitest.shared.ts';

const dom = ['src/**/*.test.tsx'];

export default defineConfig({
  ...source,
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: dom,
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          include: dom,
          environment: 'jsdom',
          testTimeout: 30_000,
        },
      },
    ],
  },
});
