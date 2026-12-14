import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build } from 'vite/pack';
import { SERVER_FILE } from '@kestack/connect-plugin-contract/package';

export const SERVER_ENTRIES = ['src/server.ts', 'src/server/index.ts'] as const;

export const serverEntryOf = (root: string): string | null =>
  SERVER_ENTRIES.find((entry) => existsSync(join(root, entry))) ?? null;

const MAIN = 'connect-main.ts';

const mainOf = (entry: string) =>
  [
    `import server from './${relative('src', entry).split('\\').join('/')}';`,
    `import { serve } from '@kestack/connect-plugin/server';`,
    'serve(server);',
    '',
  ].join('\n');

export const buildServer = async (root: string, out: string) => {
  const entry = serverEntryOf(root);
  if (entry === null)
    throw new Error(
      `${root} has no ${SERVER_ENTRIES.join(' or ')}: it is not a Plugin`,
    );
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
        load: (id: string) => (id === main ? mainOf(entry) : null),
      },
    ],
  });
};
