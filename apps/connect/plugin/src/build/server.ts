import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite/pack';
import { SERVER_FILE } from '../contract/index.js';

export const SERVER_ENTRY = 'src/server/index.ts';

export const OLD_SERVER_ENTRY = 'src/server.ts';

const MAIN = 'connect-main.ts';

const mainOf = (root: string) =>
  [
    `import server from './${existsSync(join(root, SERVER_ENTRY)) ? 'server/index.ts' : 'server.ts'}';`,
    `import { serve } from '@kestack/connect-plugin/node';`,
    'serve(server);',
    '',
  ].join('\n');

export const buildServer = async (root: string, out: string) => {
  const main = join(root, 'src', MAIN);
  await build({
    config: false,
    cwd: root,
    entry: { [SERVER_FILE.replace(/\.mjs$/, '')]: MAIN },
    outDir: out,
    clean: false,
    format: 'esm',
    platform: 'node',
    fixedExtension: true,
    minify: true,
    dts: false,
    publint: false,
    logLevel: 'warn',
    tsconfig: join(root, 'tsconfig.json'),
    outputOptions: { codeSplitting: false },
    inputOptions: {
      resolve: {
        conditionNames: ['@kestack/source', 'node', 'import', 'default'],
      },
    },
    deps: { alwaysBundle: [/./], onlyBundle: false },
    plugins: [
      {
        name: 'connect-plugin-main',
        resolveId: (id: string) => (id === MAIN ? main : null),
        load: (id: string) => (id === main ? mainOf(root) : null),
      },
    ],
  });
};
