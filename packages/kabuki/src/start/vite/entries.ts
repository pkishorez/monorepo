import type { Build, Script } from '../contract/index.ts';
import type { Platform } from '../platform/index.ts';
import type { Files } from './files.ts';

export const HANDLER = 'virtual:kabuki-start/handler';
export const WORKER = 'virtual:kabuki-start/worker';
export const CLIENT = 'virtual:kabuki-start/client';
export const PRERENDER = 'virtual:kabuki-start/prerender';
export const BUILD = 'virtual:kabuki-start/build';

export const ENTRY = 'kabuki-start';

const from = (file: string) => JSON.stringify(file.replace(/\\/g, '/'));

export const handlerModule = (files: Files) =>
  [
    `import { handler } from '@kestack/kabuki/start/server';`,
    `import app from ${from(files.app)};`,
    files.loaders
      ? `import server from ${from(files.loaders)};`
      : `const server = undefined;`,
    `import build from '${BUILD}';`,
    `export default handler({ app, server, build });`,
  ].join('\n');

export const prerenderModule = (files: Files) =>
  [
    `import { prerender } from '@kestack/kabuki/start/server';`,
    `import app from ${from(files.app)};`,
    files.loaders
      ? `import server from ${from(files.loaders)};`
      : `const server = undefined;`,
    `import build from '${BUILD}';`,
    `export default prerender({ app, server, build });`,
  ].join('\n');

export const workerEntry = (platform: Platform) =>
  [
    `import { ${platform.serve.name} as serve } from ${JSON.stringify(platform.serve.from)};`,
    `import handler from '${HANDLER}';`,
    `export default serve(handler);`,
  ].join('\n');

export const clientEntry = (files: Files, devStyles?: string) =>
  [
    `import { client } from '@kestack/kabuki/start/client';`,
    `import app from ${from(files.app)};`,
    ...(devStyles
      ? [
          `for (const link of window.document.querySelectorAll('link[rel="stylesheet"][href=${JSON.stringify(devStyles)}]'))`,
          `  if (link.sheet) link.sheet.disabled = true;`,
        ]
      : []),
    `const drawn = import.meta.hot?.data.hydrated;`,
    `const hydrated = drawn`,
    `  ? drawn.then((page) => (page.redraw(app), page))`,
    `  : client(app);`,
    `if (import.meta.hot) {`,
    `  import.meta.hot.data.hydrated = hydrated;`,
    `  import.meta.hot.accept();`,
    `}`,
  ].join('\n');

export const buildModule = (build: Build) =>
  `export default ${JSON.stringify(build)};`;

export const devScripts = (html: string): ReadonlyArray<Script> => {
  const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? '';
  return Array.from(
    head.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g),
    ([, attributes = '', code = '']) => {
      const src = /\bsrc="([^"]*)"/.exec(attributes)?.[1];
      return src !== undefined ? { src } : { code };
    },
  );
};
