import { fileURLToPath } from 'node:url';
import { build } from 'vite';

await build({
  configFile: false,
  logLevel: 'error',
  ssr: {
    noExternal: true,
    resolve: { conditions: ['@kestack/source', 'node'] },
  },
  build: {
    outDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    ssr: fileURLToPath(new URL('../src/main.ts', import.meta.url)),
    rolldownOptions: {
      output: {
        entryFileNames: 'connect.mjs',
        codeSplitting: false,
        banner: '#!/usr/bin/env node',
      },
    },
  },
});
