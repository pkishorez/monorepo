import { defineConfig } from 'vitest/config';

// Tests run without vite.config.ts, whose plugin would start the Deck Server.
export default defineConfig({
  resolve: { conditions: ['@kestack/source'] },
  ssr: { resolve: { conditions: ['@kestack/source'] } },
  test: { include: ['src/**/*.test.ts'] },
});
