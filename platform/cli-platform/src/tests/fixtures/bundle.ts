import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

export const bundle = async (outDir: string, version: string) => {
  await build({
    configFile: false,
    logLevel: 'error',
    define: { VERSION: JSON.stringify(version) },
    ssr: {
      noExternal: true,
      resolve: { conditions: ['@kestack/source', 'node'] },
    },
    build: {
      outDir,
      emptyOutDir: false,
      ssr: fileURLToPath(new URL('./program.ts', import.meta.url)),
      rolldownOptions: {
        output: { entryFileNames: 'program.mjs', codeSplitting: false },
      },
    },
  });
  return join(outDir, 'program.mjs');
};
