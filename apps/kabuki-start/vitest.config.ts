import { defineConfig, mergeConfig } from 'vitest/config';
import { source } from '../../vitest.shared.ts';

export default mergeConfig(
  defineConfig(source),
  defineConfig({
    test: {
      include: ['src/**/*.test.ts'],
      passWithNoTests: true,
      // Where the browser's clients call, as Vite would inline it.
      env: { VITE_POCKET_URL: 'https://pocket.test/' },
    },
  }),
);
