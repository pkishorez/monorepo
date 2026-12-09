import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { baseOf, SHELL, UI_ENTRY, UI_STYLES } from './ui.js';

export const DEV_DIR = join('dist', '.connect-plugin-dev');

const FAKE_SERVER = 'src/server/fake.ts';

const REAL_SERVER = 'src/server/index.ts';

const posix = (path: string) => path.split('\\').join('/');

const quoted = (path: string) => JSON.stringify(posix(path));

const serverOf = (root: string) =>
  existsSync(join(root, FAKE_SERVER))
    ? join(root, FAKE_SERVER)
    : join(root, REAL_SERVER);

const THEME_SCRIPT = [
  `const asked = new URLSearchParams(location.search).get('theme');`,
  `const dark = matchMedia('(prefers-color-scheme: dark)');`,
  `const apply = () => {`,
  `  const theme = asked ?? (dark.matches ? 'dark' : 'light');`,
  `  document.documentElement.setAttribute('data-ui-theme', theme);`,
  `};`,
  `apply();`,
  `dark.addEventListener('change', apply);`,
].join('\n');

const page = (title: string) =>
  [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />',
    `<title>${title.replace(/</g, '&lt;')} · fake</title>`,
    `<script>${THEME_SCRIPT}</script>`,
    '</head>',
    '<body>',
    '<div id="root"></div>',
    '<script type="module" src="./dev.ts"></script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');

const css = (tmp: string, root: string) =>
  [
    `@import '@kestack/web-platform/ui-deprecated/theme/global.css';`,
    `@import '@kestack/web-platform/ui/fonts.css';`,
    `@import '@kestack/web-platform/ui/foundations.css';`,
    `@source ${quoted(relative(tmp, join(root, 'src')))};`,
    `@source not ${quoted(relative(tmp, join(root, 'src', 'server')))};`,
    `@source ${quoted(relative(tmp, SHELL))};`,
    ...(existsSync(join(root, UI_STYLES))
      ? [`@import ${quoted(relative(tmp, join(root, UI_STYLES)))};`]
      : []),
    'html, body { background: var(--background); color: var(--foreground); }',
    '#root { height: 100dvh; }',
    '',
  ].join('\n');

const entry = (root: string) =>
  [
    `import { devChrome, DevFrame, devPage } from '@kestack/connect-plugin/page-runtime';`,
    `import page from ${quoted(join(root, UI_ENTRY))};`,
    `import server from ${quoted(serverOf(root))};`,
    `import './dev.css';`,
    `void devPage({ root: document.getElementById('root'), page, server, Frame: DevFrame, chrome: devChrome });`,
    '',
  ].join('\n');

export const devServer = async (options: {
  readonly root: string;
  readonly title: string;
  readonly port?: number;
}): Promise<ViteDevServer> => {
  const { root } = options;
  const tmp = join(root, DEV_DIR);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'index.html'), page(options.title));
  writeFileSync(join(tmp, 'dev.css'), css(tmp, root));
  writeFileSync(join(tmp, 'dev.ts'), entry(root));
  const server = await createServer({
    ...baseOf(root),
    root: tmp,
    publicDir: false,
    server: {
      host: true,
      ...(options.port === undefined ? {} : { port: options.port }),
    },
  });
  await server.listen();
  return server;
};
