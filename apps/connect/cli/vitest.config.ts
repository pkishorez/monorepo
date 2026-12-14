import { defineConfig } from 'vitest/config';
import { source } from '../../../vitest.shared.ts';

const DOM = 'src/**/*.dom.test.ts';

export default defineConfig({
  ...source,
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'node', include: ['src/**/*.test.ts'], exclude: [DOM] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          include: [DOM],
          environment: 'jsdom',
          globalSetup: ['src/services/build/tests/fixtures/bundle.ts'],
        },
      },
    ],
  },
});
