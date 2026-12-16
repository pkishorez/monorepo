import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: { main: 'src/main.ts', testing: 'src/testing.ts' },
    format: 'esm',
    platform: 'node',
    fixedExtension: false,
    dts: false,
    sourcemap: true,
    publint: false,
    inputOptions: {
      resolve: {
        conditionNames: ['@kestack/source', 'node', 'import', 'default'],
      },
    },
    deps: {
      alwaysBundle: [/^@kestack\/connect-/],
      neverBundle: [/^node:/, /^(?!@kestack\/connect-)[^./]/],
    },
  },
});
