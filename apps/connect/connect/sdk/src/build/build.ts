import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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
const CARDS_ENTRY = 'virtual:connect-app/cards';

const CARDS_SOURCE = 'src/app-cards.tsx';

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

const inHtml = (script: string) =>
  script.replaceAll('</script', '<\\/script').replaceAll('<!--', '\\x3C!--');

const pageOf = (app: string, script: string) => {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><script type="module">${inHtml(script)}</script></body></html>`;
  const version = createHash('sha256').update(html).digest('hex').slice(0, 16);
  return { uri: `ui://${app}/${version}.html`, html };
};

const buildServer = (
  folder: string,
  conditions: ReadonlyArray<string>,
  cardPage: ReturnType<typeof pageOf> | null,
) =>
  buildScript({
    root: folder,
    configFile: false,
    logLevel: 'error',
    plugins: [
      virtualEntry(
        SERVER_ENTRY,
        `import app from ${JSON.stringify(join(folder, 'src/app-server.ts'))};\nimport { runAppServerOnNode } from '@kestack/connect-sdk/server/node';\nrunAppServerOnNode(app${cardPage === null ? '' : `, ${JSON.stringify(cardPage)}`});\n`,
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

const buildPage = (
  folder: string,
  conditions: ReadonlyArray<string>,
  {
    entry,
    code,
    file,
  }: {
    readonly entry: string;
    readonly code: string;
    readonly file: string;
  },
) =>
  buildScript({
    root: folder,
    configFile: false,
    logLevel: 'error',
    resolve: {
      dedupe: ['effect', 'react', 'react-dom'],
      conditions: [...conditions, ...defaultClientConditions],
    },
    plugins: [
      virtualEntry(entry, code),
      tailwindcss(),
      viteReact(),
      stylesInScript(file),
    ],
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: () => true,
      rolldownOptions: {
        input: entry,
        output: {
          format: 'es',
          entryFileNames: file,
          codeSplitting: false,
        },
      },
    },
  });

const buildUi = (folder: string, conditions: ReadonlyArray<string>) =>
  buildPage(folder, conditions, {
    entry: UI_ENTRY,
    file: UI_FILE,
    code: `import app from ${JSON.stringify(join(folder, 'src/app-ui.tsx'))};\nimport { mountAppUi } from '@kestack/connect-sdk/ui/browser';\nmountAppUi(app);\n`,
  });

const buildCards = async (
  app: string,
  folder: string,
  conditions: ReadonlyArray<string>,
) => {
  const source = join(folder, CARDS_SOURCE);
  if (!existsSync(source)) return null;
  const script = await buildPage(folder, conditions, {
    entry: CARDS_ENTRY,
    file: 'cards.mjs',
    code: `import cards from ${JSON.stringify(source)};\nimport { mountAppCards } from '@kestack/connect-sdk/cards/browser';\nmountAppCards(cards);\n`,
  });
  return pageOf(app, script);
};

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
    buildCards(manifest.id, folder, conditions).then((cardPage) =>
      buildServer(folder, conditions, cardPage),
    ),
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
