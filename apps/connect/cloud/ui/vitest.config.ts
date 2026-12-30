import { configDefaults, defineConfig } from 'vitest/config';
import { source } from '../../../../vitest.shared.ts';

const PLAYED_IN_CHROME = 'src/tests/scenes.test.ts';

export default defineConfig({
  test: {
    projects: [
      {
        ...source,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          exclude: [...configDefaults.exclude, PLAYED_IN_CHROME],
        },
      },
      {
        ...source,
        test: {
          name: 'chrome',
          environment: 'node',
          include: [PLAYED_IN_CHROME],
          testTimeout: 300_000,
        },
      },
    ],
  },
});
