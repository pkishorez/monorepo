import { defineConfig } from 'vitest/config';
import { source } from '../../vitest.shared.ts';

const drawnOnAServer = ['src/start/tests/{build,server}.test.tsx'];

export default defineConfig({
  ...source,
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['src/**/*.test.ts', ...drawnOnAServer],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          include: ['src/**/*.test.tsx'],
          exclude: drawnOnAServer,
          environment: 'jsdom',
        },
      },
    ],
  },
});
