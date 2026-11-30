import { join } from 'node:path';

const SERVER = 'server.ts';

const MAIN = 'connect-main.ts';

const mainOf = () =>
  [
    `import server from './${SERVER}';`,
    `import { serve } from '@kestack/connect/plugin/node';`,
    'serve(server);',
    '',
  ].join('\n');

export const pluginPack = (name: string, root: string) => {
  const main = join(root, 'src', MAIN);
  return {
    entry: { [name]: MAIN },
    outDir: 'dist',
    format: 'esm' as const,
    platform: 'node' as const,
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
    deps: { alwaysBundle: [/./], onlyBundle: false as const },
    plugins: [
      {
        name: 'connect-plugin-main',
        resolveId: (id: string) => (id === MAIN ? main : null),
        load: (id: string) => (id === main ? mainOf() : null),
      },
    ],
  };
};
