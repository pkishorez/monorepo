import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { Schema } from 'effect';
import { build, defaultClientConditions, defaultServerConditions } from 'vite';
import type { InlineConfig, Plugin } from 'vite';
import {
  appManifest,
  AppPackage,
  MANIFEST_FILE,
  SERVER_FILE,
  UI_FILE,
} from '../connect/index.ts';
import type { AppManifest } from '../connect/index.ts';

const SERVER_ENTRY = 'virtual:connect-app/server';
const UI_ENTRY = 'virtual:connect-app/ui';

const virtualEntry = (id: string, code: string): Plugin => ({
  name: `connect-app:${id}`,
  resolveId: (source) => (source === id ? `\0${id}` : null),
  load: (resolved) => (resolved === `\0${id}` ? code : null),
});

const stylesInScript = (file: string): Plugin => ({
  name: 'connect-app:styles-in-script',
  enforce: 'post',
  generateBundle(_, bundle) {
    const sheets = Object.values(bundle).filter(
      (output) => output.type === 'asset' && output.fileName.endsWith('.css'),
    );
    const script = bundle[file];
    if (script?.type !== 'chunk') return;
    const css = sheets
      .map((sheet) => (sheet.type === 'asset' ? String(sheet.source) : ''))
      .join('\n');
    for (const sheet of sheets) delete bundle[sheet.fileName];
    if (css !== '')
      script.code = `{const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);}\n${script.code}`;
  },
});

const buildScript = async (config: InlineConfig): Promise<string> => {
  const [built] = [
    await build({ ...config, build: { ...config.build, write: false } }),
  ].flat();
  if (built === undefined || !('output' in built))
    throw new Error('The build made no script');
  return built.output[0].code;
};

const buildServer = (folder: string, conditions: ReadonlyArray<string>) =>
  buildScript({
    root: folder,
    configFile: false,
    logLevel: 'error',
    plugins: [
      virtualEntry(
        SERVER_ENTRY,
        `import app from ${JSON.stringify(join(folder, 'src/app-server.ts'))};\nimport { runAppServerOnNode } from '@kestack/connect-sdk/server/node';\nrunAppServerOnNode(app);\n`,
      ),
    ],
    ssr: {
      noExternal: true,
      resolve: { conditions: [...conditions, ...defaultServerConditions] },
    },
    build: {
      ssr: true,
      rolldownOptions: {
        input: SERVER_ENTRY,
        output: { entryFileNames: SERVER_FILE, codeSplitting: false },
      },
    },
  });

const buildUi = (folder: string, conditions: ReadonlyArray<string>) =>
  buildScript({
    root: folder,
    configFile: false,
    logLevel: 'error',
    resolve: {
      dedupe: ['effect', 'react', 'react-dom'],
      conditions: [...conditions, ...defaultClientConditions],
    },
    plugins: [
      virtualEntry(
        UI_ENTRY,
        `import app from ${JSON.stringify(join(folder, 'src/app-ui.tsx'))};\nimport { mountAppUi } from '@kestack/connect-sdk/ui/browser';\nmountAppUi(app);\n`,
      ),
      tailwindcss(),
      viteReact(),
      stylesInScript(UI_FILE),
    ],
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: () => true,
      rolldownOptions: {
        input: UI_ENTRY,
        output: {
          format: 'es',
          entryFileNames: UI_FILE,
          codeSplitting: false,
        },
      },
    },
  });

/** Makes an App's three files, or leaves the last ones as they were when it fails. */
export const buildApp = async (
  folder: string,
  conditions: ReadonlyArray<string> = [],
): Promise<AppManifest> => {
  const found = Schema.decodeUnknownSync(AppPackage)(
    JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')),
  );
  const manifest = appManifest(found);
  const [server, ui] = await Promise.all([
    buildServer(folder, conditions),
    buildUi(folder, conditions),
  ]);
  const dist = join(folder, 'dist');
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist);
  writeFileSync(join(dist, SERVER_FILE), server);
  writeFileSync(join(dist, UI_FILE), ui);
  writeFileSync(
    join(dist, MANIFEST_FILE),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return manifest;
};
