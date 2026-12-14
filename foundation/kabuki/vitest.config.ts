import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { source } from '../../vitest.shared.ts';

const drawnOnAServer = ['src/start/tests/{build,server}.test.tsx'];

const fixture = (path: string) =>
  fileURLToPath(new URL(`./src/pwa/${path}.ts`, import.meta.url));

export default defineConfig({
  ...source,
  test: {
    alias: {
      'virtual:kabuki/pwa/build': fixture('worker/tests/virtual-build'),
      'virtual:kabuki/pwa/client': fixture('page/tests/virtual-client'),
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['src/**/*.test.ts', ...drawnOnAServer],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          include: ['src/**/*.test.tsx'],
          exclude: drawnOnAServer,
          environment: 'jsdom',
        },
      },
    ],
  },
});
