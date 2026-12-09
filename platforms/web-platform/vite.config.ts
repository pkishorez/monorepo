import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

const fixture = (name: string) =>
  fileURLToPath(new URL(`./test/pwa/${name}.ts`, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Cosmos reads every workspace package, this one too, from its `src`, as
  // an app does under `vite dev`, so the examples import it by name.
  resolve: {
    conditions: [
      '@kestack/source',
      'module',
      'browser',
      'development|production',
    ],
  },
  // Every module is its own file in dist, as in src, so each layer's
  // subpath loads only what it uses.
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
    // Declaration maps send Go to Definition to the source, not the .d.ts.
    dts: { sourcemap: true },
    sourcemap: true,
    publint: false,
    // A file imported `?url` stays an import, for the app's bundler to ship.
    deps: {
      neverBundle: [/^virtual:/, /^node:/, /\?url$/],
    },
  },
  test: {
    alias: {
      'virtual:web-platform/pwa/build': fixture('virtual-build'),
      'virtual:web-platform/pwa/client': fixture('virtual-client'),
    },
  },
});
