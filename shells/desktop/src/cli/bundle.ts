import { mkdirSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join } from 'node:path';
import { build, type Plugin } from 'vite';
import { capabilityHalves } from '@kestack/web-platform/capabilities/node';
import type { ShellConfig } from '@kestack/web-platform/shell/config';

/*
 * The desktop app as Electron runs it, written to `<app>/.shell/desktop`:
 *
 * - `main.mjs`     the shell's main process with the app's shell config
 *                  and the `desktop` half of every capability the app
 *                  depends on, found as the PWA's worker finds the
 *                  `worker` halves;
 * - `preload.cjs`  the page's bridge, one CommonJS file, as a sandboxed
 *                  preload script must be;
 * - `package.json` what Electron reads to start it.
 *
 * Everything but Electron and Node's own modules is bundled in, so the
 * folder runs, and packages, with no node_modules.
 */

export const OUT_DIR = '.shell/desktop';

const MAIN_ID = 'virtual:kestack-desktop/main';

/** The main script: the shell, started with this app's config and plugins. */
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

/** Bundles one script for Electron's main process or its preload. */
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
  /** The app's folder, with its package.json and shell.config.ts. */
  readonly root: string;
  readonly shell: ShellConfig;
  readonly url: string;
  /** Whether workspace packages are read from source (`@kestack/source`). */
  readonly source: boolean;
}

/** Writes the desktop app to `<root>/.shell/desktop`; answers the folder and the plugins in it. */
export const bundleDesktop = async ({
  root,
  shell,
  url,
  source,
}: BundleOptions) => {
  const outDir = join(root, OUT_DIR);
  mkdirSync(outDir, { recursive: true });
  const conditions = [
    ...(source ? ['@kestack/source'] : []),
    'node',
    'import',
    'module',
    'default',
  ];
  const halves = capabilityHalves(root, 'desktop');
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
