import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { REVISION } from '@kestack/connect-contracts/launcher/for-connect-server';

const FILE = 'connect-server.mjs';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

await build({
  configFile: false,
  logLevel: 'error',
  ssr: {
    noExternal: true,
    resolve: { conditions: ['@kestack/source', 'node'] },
  },
  build: {
    outDir: dist,
    ssr: fileURLToPath(new URL('../src/main.ts', import.meta.url)),
    rolldownOptions: {
      output: { entryFileNames: FILE, codeSplitting: false },
    },
  },
});

writeFileSync(`${dist}connect.json`, JSON.stringify({ launcher: REVISION }));
