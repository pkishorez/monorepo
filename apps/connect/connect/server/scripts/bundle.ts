import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { PROVIDED_TO_APPS } from '@kestack/connect-contracts/compatibility';
import { VERSION } from '@kestack/connect-contracts/launcher/for-connect-server';
import manifest from '../package.json' with { type: 'json' };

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

writeFileSync(
  `${dist}release.json`,
  JSON.stringify({
    version: manifest.version,
    file: FILE,
    sha256: createHash('sha256')
      .update(readFileSync(`${dist}${FILE}`))
      .digest('hex'),
    needsLauncher: VERSION,
    provides: PROVIDED_TO_APPS,
  }),
);
