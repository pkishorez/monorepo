import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: { todos: 'src/server/main.ts' },
    outDir: 'dist',
    format: 'esm',
    platform: 'node',
    fixedExtension: true,
    minify: true,
    dts: false,
    publint: false,
    tsconfig: 'tsconfig.json',
    outputOptions: { codeSplitting: false },
    inputOptions: {
      resolve: {
        conditionNames: ['@kestack/source', 'node', 'import', 'default'],
      },
    },
    deps: { alwaysBundle: [/./], onlyBundle: false },
  },
});
