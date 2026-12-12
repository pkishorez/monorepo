import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { conditions: ['@kestack/source'] },
  ssr: { resolve: { conditions: ['@kestack/source'] } },
  test: { include: ['src/**/*.test.ts'] },
});
