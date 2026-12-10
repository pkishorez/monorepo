import { builtinModules } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const outDir = join(root, '.desktop');
const external = [
  'electron',
  /^electron\//,
  'vite',
  'get-windows',
  ...builtinModules,
  /^node:/,
];

const bundle = (entry: string, file: string, format: 'es' | 'cjs') =>
  build({
    configFile: false,
    root,
    logLevel: 'warn',
    publicDir: false,
    ssr: { target: 'node', noExternal: true },
    build: {
      ssr: true,
      outDir,
      emptyOutDir: false,
      minify: false,
      sourcemap: true,
      reportCompressedSize: false,
      rolldownOptions: {
        input: join(root, entry),
        external,
        output: { format, entryFileNames: file, codeSplitting: false },
      },
    },
  });

await bundle('desktop/main/index.ts', 'main.mjs', 'es');
await bundle('desktop/preload.ts', 'preload.cjs', 'cjs');
