import { defineConfig } from 'vitest/config';
import { source } from '../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: {
    include: ['infra/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
