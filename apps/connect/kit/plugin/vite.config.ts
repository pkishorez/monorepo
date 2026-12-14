import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: { index: 'src/index.ts', server: 'src/server.ts', ui: 'src/ui.ts' },
    tsconfig: '../../tsconfig.kit-plugin.json',
    format: 'esm',
    platform: 'neutral',
    dts: true,
    sourcemap: true,
    publint: false,
    inputOptions: {
      resolve: {
        conditionNames: ['@kestack/source', 'browser', 'import', 'default'],
      },
    },
    deps: {
      alwaysBundle: [/^@kestack\/connect-/, /^@kestack\/opfs-files/],
      neverBundle: [/^node:/, /\?worker/],
    },
  },
});
