import { defineConfig, mergeConfig } from 'vitest/config';
import { source } from '../../vitest.shared.ts';

export default mergeConfig(
  defineConfig(source),
  defineConfig({
    test: {
      include: ['src/**/*.test.ts'],
      sequence: { concurrent: true },
    },
  }),
);
