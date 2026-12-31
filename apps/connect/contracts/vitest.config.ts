import { defineConfig } from 'vitest/config';
import { source } from '../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: { include: ['{generate,compatibility,cards,mcp,src}/**/*.test.ts'] },
});
