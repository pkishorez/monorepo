import { defineConfig, mergeConfig } from 'vitest/config';
import { source } from '../../vitest.shared.ts';

export default mergeConfig(
  defineConfig(source),
  defineConfig({
    test: {
      include: ['src/**/*.test.ts'],
      passWithNoTests: true,
      // Where the browser's client calls, as Vite would inline it.
      env: { VITE_API_URL: 'https://api.test' },
    },
  }),
);
