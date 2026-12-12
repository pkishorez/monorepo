import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

const fixture = (name: string) =>
  fileURLToPath(new URL(`./test/pwa/${name}.ts`, import.meta.url));

const notBuilt = ['**/node_modules/**', '**/dist/**'];
const inNode = ['**/*.test.ts', '**/*.ssr.test.tsx'];
const inDom = ['**/*.dom.test.ts', '**/*.test.tsx'];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    conditions: [
      '@kestack/source',
      'module',
      'browser',
      'development|production',
    ],
  },
  pack: {
    entry: [
      'src/**/*.{ts,tsx}',
      '!src/**/*.test.{ts,tsx}',
      '!src/**/tests/**',
      '!src/**/*.fixture.tsx',
      '!src/**/fixtures/**',
      '!src/cosmos.decorator.tsx',
      '!src/**/*.d.ts',
    ],
    tsconfig: 'tsconfig.build.json',
    unbundle: true,
    format: 'esm',
    platform: 'neutral',
    dts: { sourcemap: true },
    sourcemap: true,
    publint: false,
    deps: {
      neverBundle: [/^virtual:/, /^node:/, /\?url$/],
    },
  },
  test: {
    alias: {
      'virtual:web-platform/pwa/build': fixture('virtual-build'),
      'virtual:web-platform/pwa/client': fixture('virtual-client'),
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: inNode,
          exclude: [...notBuilt, '**/*.dom.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: inDom,
          exclude: [...notBuilt, '**/*.ssr.test.tsx'],
        },
      },
    ],
  },
});
