import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, resolve } from 'node:path';
import type { Options as PackagerOptions } from '@electron/packager';
import { build } from 'vite';
import type { Plugin } from 'vite';
import {
  pluginHalves,
  pluginPackages,
} from '@kestack/web-platform/plugins/node';
import { copyWebsite } from '@kestack/web-platform/app/website';
import type { DesktopAppConfig } from '../config/index.ts';

export const OUT_DIR = '.shell/desktop';

const MAIN_ID = 'virtual:kestack-desktop/main';

export const mainSource = (
  configFile: string,
  url: string,
  halves: ReadonlyArray<string>,
  carried: Readonly<Record<string, string>> = {},
) => {
  const imports = halves.map(
    (specifier, at) =>
      `import plugin${at} from ${JSON.stringify(specifier)};\n`,
  );
  const names = halves.map((_, at) => `plugin${at}`).join(', ');
  return `import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { desktopAppOf } from '@kestack/desktop-platform/config';
import { start } from '@kestack/desktop-platform/main';
import app from ${JSON.stringify(configFile)};
${imports.join('')}
const here = fileURLToPath(new URL('.', import.meta.url));
start({
  shell: desktopAppOf(app),
  url: ${JSON.stringify(url)},
  web: join(here, 'web'),
  plugins: [${names}],
  carried: ${JSON.stringify(carried)},
  preload: join(here, 'preload.cjs'),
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
  readonly shell: DesktopAppConfig;
  readonly url: string;
  readonly dist: string;
  readonly fromSource: boolean;
}

export const bundleDesktop = async ({
  root,
  shell,
  url,
  dist,
  fromSource,
}: BundleOptions) => {
  const outDir = join(root, OUT_DIR);
  mkdirSync(outDir, { recursive: true });
  const website = copyWebsite(dist, join(outDir, 'web'));
  const conditions = [
    ...(fromSource ? ['@kestack/source'] : []),
    'node',
    'import',
    'module',
    'default',
  ];
  const halves = pluginHalves(root, 'desktop');
  const carried = Object.fromEntries(
    pluginPackages(root)
      .filter((plugin) => plugin.halves.desktop !== undefined)
      .map((plugin) => [plugin.name, plugin.version]),
  );
  await bundle({
    root,
    outDir,
    entry: MAIN_ID,
    file: 'main.mjs',
    format: 'es',
    conditions,
    plugins: [
      virtualMain(
        mainSource(join(root, 'app.config.ts'), url, halves, carried),
      ),
    ],
  });
  await bundle({
    root,
    outDir,
    entry: '@kestack/desktop-platform/preload',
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
        version: `1.0.${shell.desktop.build}`,
        main: 'main.mjs',
        private: true,
      },
      null,
      2,
    )}\n`,
  );
  return { outDir, halves, website };
};

export interface PackageConfigInput {
  readonly root: string;
  readonly shell: DesktopAppConfig;
  readonly outDir: string;
  readonly out: string;
  readonly electronVersion: string;
  readonly platform?: PackagerOptions['platform'];
  readonly arch?: PackagerOptions['arch'];
  readonly sign?: boolean;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

export const packagerOptions = ({
  root,
  shell,
  outDir,
  out,
  electronVersion,
  platform,
  arch,
  sign = false,
  env = process.env,
}: PackageConfigInput): PackagerOptions => {
  const icon =
    shell.desktop.icon === undefined
      ? undefined
      : resolve(root, shell.desktop.icon);
  if (icon !== undefined && !existsSync(icon))
    throw new Error(
      `app.config.ts: desktop.icon "${shell.desktop.icon}" not found at ${icon}.`,
    );

  const identity = env['APPLE_IDENTITY'];
  const shouldSign = sign || (identity !== undefined && identity !== '');
  const appleId = env['APPLE_ID'];
  const appleIdPassword = env['APPLE_APP_SPECIFIC_PASSWORD'];
  const teamId = env['APPLE_TEAM_ID'];
  const shouldNotarize =
    appleId !== undefined &&
    appleId !== '' &&
    appleIdPassword !== undefined &&
    appleIdPassword !== '' &&
    teamId !== undefined &&
    teamId !== '';

  if (shouldNotarize && !shouldSign)
    throw new Error(
      'Notarizing requires macOS code signing: pass --sign or set APPLE_IDENTITY.',
    );

  return {
    dir: outDir,
    out,
    name: shell.name,
    appBundleId: shell.id,
    appVersion: `1.0.${shell.desktop.build}`,
    buildVersion: String(shell.desktop.build),
    electronVersion,
    protocols: [{ name: shell.name, schemes: [shell.id] }],
    overwrite: true,
    asar: true,
    quiet: true,
    ...(icon !== undefined ? { icon } : {}),
    ...(shell.desktop.category !== undefined
      ? { appCategoryType: shell.desktop.category }
      : {}),
    ...(platform !== undefined ? { platform } : {}),
    ...(arch !== undefined ? { arch } : {}),
    ...(shouldSign
      ? {
          osxSign:
            identity !== undefined && identity !== '' ? { identity } : true,
        }
      : {}),
    ...(shouldNotarize
      ? {
          osxNotarize: {
            appleId,
            appleIdPassword,
            teamId,
          },
        }
      : {}),
  };
};
