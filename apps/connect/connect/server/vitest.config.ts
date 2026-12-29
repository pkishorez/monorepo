import { defineConfig } from 'vitest/config';
import { source } from '../../../../vitest.shared.ts';

export default defineConfig({
  ...source,
  test: { env: { TZ: 'Europe/Berlin' } },
});
