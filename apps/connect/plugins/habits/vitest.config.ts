import { defineConfig } from 'vitest/config';
import { source } from '../../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['src/server/**/*.test.ts', 'src/tests/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          include: ['src/ui/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
        },
      },
    ],
  },
});
