import { mkdirSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join } from 'node:path';
import { build } from 'vite';
import type { Plugin } from 'vite';
import { pluginHalves } from '@kestack/web-platform/plugins/node';
import type { ShellConfig } from '@kestack/web-platform/shell/config';

export const OUT_DIR = '.shell/desktop';

const MAIN_ID = 'virtual:kestack-desktop/main';

export const mainSource = (
  configFile: string,
  url: string,
  halves: ReadonlyArray<string>,
) => {
  const imports = halves.map(
    (specifier, at) =>
      `import plugin${at} from ${JSON.stringify(specifier)};\n`,
  );
  const names = halves.map((_, at) => `plugin${at}`).join(', ');
  return `import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from '@kestack/desktop-shell/main';
import shell from ${JSON.stringify(configFile)};
${imports.join('')}
start({
  shell,
  url: ${JSON.stringify(url)},
  plugins: [${names}],
  preload: join(fileURLToPath(new URL('.', import.meta.url)), 'preload.cjs'),
});
`;
};

const virtualMain = (source: string): Plugin => ({
  name: 'kestack-desktop:main',
  resolveId: (id) => (id === MAIN_ID ? `\0${MAIN_ID}` : undefined),
  load: (id) => (id === `\0${MAIN_ID}` ? source : undefined),
});

const external = ['electron', /^electron\//, ...builtinModules, /^node:/];

const bundle = (input: {
  readonly root: string;
  readonly outDir: string;
  readonly entry: string;
  readonly file: string;
  readonly format: 'es' | 'cjs';
  readonly conditions: ReadonlyArray<string>;
  readonly plugins: ReadonlyArray<Plugin>;
}) =>
  build({
    configFile: false,
    root: input.root,
    logLevel: 'warn',
    publicDir: false,
    plugins: [...input.plugins],
    resolve: { conditions: [...input.conditions] },
    ssr: {
      target: 'node',
      noExternal: true,
      resolve: {
        conditions: [...input.conditions],
        externalConditions: [...input.conditions],
      },
    },
    build: {
      ssr: true,
      outDir: input.outDir,
      emptyOutDir: false,
      copyPublicDir: false,
      minify: false,
      sourcemap: true,
      reportCompressedSize: false,
      rolldownOptions: {
        input: input.entry,
        external,
        output: {
          format: input.format,
          entryFileNames: input.file,
          codeSplitting: false,
        },
      },
    },
  });

export interface BundleOptions {
  readonly root: string;
  readonly shell: ShellConfig;
  readonly url: string;
  readonly fromSource: boolean;
}

export const bundleDesktop = async ({
  root,
  shell,
  url,
  fromSource,
}: BundleOptions) => {
  const outDir = join(root, OUT_DIR);
  mkdirSync(outDir, { recursive: true });
  const conditions = [
    ...(fromSource ? ['@kestack/source'] : []),
    'node',
    'import',
    'module',
    'default',
  ];
  const halves = pluginHalves(root, 'desktop');
  await bundle({
    root,
    outDir,
    entry: MAIN_ID,
    file: 'main.mjs',
    format: 'es',
    conditions,
    plugins: [
      virtualMain(mainSource(join(root, 'shell.config.ts'), url, halves)),
    ],
  });
  await bundle({
    root,
    outDir,
    entry: '@kestack/desktop-shell/preload',
    file: 'preload.cjs',
    format: 'cjs',
    conditions,
    plugins: [],
  });
  writeFileSync(
    join(outDir, 'package.json'),
    `${JSON.stringify(
      {
        name: shell.id,
        productName: shell.name,
        version: `1.0.${shell.build}`,
        main: 'main.mjs',
        private: true,
      },
      null,
      2,
    )}\n`,
  );
  return { outDir, halves };
};
