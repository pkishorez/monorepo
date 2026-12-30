import { join } from 'node:path';
import { createBuilder } from 'vite';
import { folderFor, publish, scriptNames, VERSIONS } from './versions.ts';

const CLOUD_UI = join(import.meta.dirname, '../../../../cloud/ui');

for (const version of VERSIONS) {
  const builder = await createBuilder({
    root: CLOUD_UI,
    build: {
      outDir: folderFor(version),
      emptyOutDir: true,
      rolldownOptions: { output: { entryFileNames: scriptNames(version) } },
    },
  });
  await builder.buildApp();
}

await publish('first');
