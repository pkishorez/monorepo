import {
  existsSync,
  mkdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { build, type InlineConfig, type Plugin } from 'vite';
import {
  SHARED_MODULES,
  SHARED_SCHEME,
  type SharedModule,
  sharedSpecifier,
  UI_CSS_FILE,
  UI_FILE,
  UI_HTML_FILE,
} from '../contract/index.js';
import { pluginVite } from './vite.js';

export const UI_ENTRY = 'src/ui/page.tsx';

export const UI_STYLES = 'src/ui/styles.css';

export const VITE_CONFIG = 'vite.config.ts';

const SHARED: ReadonlySet<string> = new Set(SHARED_MODULES);

const WATCHED = /^(@kestack\/|react(-dom)?(\/|$)|effect(\/|$))/;

const isShared = (id: string): id is SharedModule => SHARED.has(id);

const posix = (path: string) => path.split('\\').join('/');

const quoted = (path: string) => JSON.stringify(posix(path));

const WEB_PLATFORM = join('node_modules', '@kestack', 'web-platform');

const webPlatformOf = (from: string): string | null => {
  const at = join(from, WEB_PLATFORM);
  if (existsSync(at)) return realpathSync(at);
  const up = dirname(from);
  return up === from ? null : webPlatformOf(up);
};

const componentCss = (tmp: string, root: string) =>
  [
    `@reference '@kestack/web-platform/ui-deprecated/theme/global.css';`,
    `@reference '@kestack/web-platform/ui/foundations.css';`,
    `@import 'tailwindcss/utilities.css' layer(utilities) source(none);`,
    ...sources(tmp, root),
    ...notWebPlatform(tmp, root),
    ...ownStyles(tmp, root),
    '',
  ].join('\n');

const NEVER_DRAWN = ['server', '**/tests', '**/*.test.ts', '**/*.test.tsx'];

const sources = (tmp: string, root: string) => {
  const src = relative(tmp, join(root, 'src'));
  return [
    `@source ${quoted(src)};`,
    ...NEVER_DRAWN.map((path) => `@source not ${quoted(join(src, path))};`),
  ];
};

const notWebPlatform = (tmp: string, root: string) => {
  const found = webPlatformOf(root);
  return found === null ? [] : [`@source not ${quoted(relative(tmp, found))};`];
};

const iframeCss = (tmp: string, root: string) =>
  [
    `@import '@kestack/web-platform/ui-deprecated/theme/global.css';`,
    `@import '@kestack/web-platform/ui/foundations.css';`,
    ...sources(tmp, root),
    ...ownStyles(tmp, root),
    'html, body, #root { height: 100%; }',
    'body { @apply bg-background text-foreground antialiased; }',
    '',
  ].join('\n');

const ownStyles = (tmp: string, root: string) =>
  existsSync(join(root, UI_STYLES))
    ? [`@import ${quoted(relative(tmp, join(root, UI_STYLES)))};`]
    : [];

const componentEntry = (root: string) =>
  [
    `import './component.css';`,
    `export { default } from ${quoted(join(root, UI_ENTRY))};`,
    '',
  ].join('\n');

const iframeEntry = (root: string) =>
  [
    `import { createElement } from 'react';`,
    `import { createRoot } from 'react-dom/client';`,
    `import { SandboxRoot } from '@kestack/connect-plugin/sandbox/react';`,
    `import page from ${quoted(join(root, UI_ENTRY))};`,
    `import './iframe.css';`,
    `createRoot(document.getElementById('root')).render(createElement(SandboxRoot, { page }));`,
    '',
  ].join('\n');

const escapedHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const iframePage = (title: string) =>
  [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<title>${escapedHtml(title)}</title>`,
    '</head>',
    '<body>',
    '<div id="root"></div>',
    '<script type="module" src="./iframe.ts"></script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');

const escapedFor = (file: string) =>
  file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const closing = (code: string, tag: string) =>
  code.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);

const onePage = (): Plugin => ({
  name: 'connect-plugin-one-page',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find(
      (output) => output.type === 'asset' && output.fileName === UI_HTML_FILE,
    );
    if (page === undefined || page.type !== 'asset')
      return this.error(`The build has no ${UI_HTML_FILE}`);
    let html = String(page.source);
    for (const [name, output] of Object.entries(bundle)) {
      if (output.type === 'chunk') {
        html = html.replace(
          new RegExp(
            `<script[^>]*src="[^"]*${escapedFor(output.fileName)}"[^>]*></script>`,
          ),
          () =>
            `<script type="module">${closing(output.code, 'script')}</script>`,
        );
        delete bundle[name];
      } else if (output.fileName.endsWith('.css')) {
        html = html.replace(
          new RegExp(
            `<link[^>]*href="[^"]*${escapedFor(output.fileName)}"[^>]*>`,
          ),
          () => `<style>${closing(String(output.source), 'style')}</style>`,
        );
        delete bundle[name];
      }
    }
    page.source = html;
  },
});

interface Sharing {
  readonly shared: Set<SharedModule>;
  readonly bundled: Set<string>;
}

const sharing = (own: string, found: Sharing): Plugin => ({
  name: 'connect-plugin-shared',
  enforce: 'pre',
  resolveId(source) {
    if (isShared(source)) return { id: source, external: true };
    if (WATCHED.test(source) && source !== own && !source.startsWith(`${own}/`))
      found.bundled.add(source);
    return null;
  },
  generateBundle(_, bundle) {
    for (const output of Object.values(bundle))
      if (output.type === 'chunk')
        for (const id of output.imports) {
          const module = id.startsWith(SHARED_SCHEME)
            ? id.slice(SHARED_SCHEME.length)
            : id;
          if (isShared(module)) found.shared.add(module);
        }
  },
});

const baseOf = (root: string): InlineConfig => {
  const configFile = join(root, VITE_CONFIG);
  return existsSync(configFile)
    ? { configFile }
    : { configFile: false, ...pluginVite() };
};

const withPlugins = (
  base: InlineConfig,
  more: ReadonlyArray<Plugin>,
): InlineConfig => ({ ...base, plugins: [...(base.plugins ?? []), ...more] });

export interface BuiltUi {
  readonly shared: ReadonlyArray<SharedModule>;
  readonly bundled: ReadonlyArray<string>;
}

export const hasUi = (root: string) => existsSync(join(root, UI_ENTRY));

export const buildUi = async (options: {
  readonly root: string;
  readonly out: string;
  readonly own: string;
  readonly title: string;
}): Promise<BuiltUi> => {
  const { root, out, own, title } = options;
  const tmp = join(root, 'dist', '.connect-plugin');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'component.css'), componentCss(tmp, root));
  writeFileSync(join(tmp, 'component.ts'), componentEntry(root));
  writeFileSync(join(tmp, 'iframe.css'), iframeCss(tmp, root));
  writeFileSync(join(tmp, 'iframe.ts'), iframeEntry(root));
  writeFileSync(join(tmp, UI_HTML_FILE), iframePage(title));
  const base = baseOf(root);
  const found: Sharing = { shared: new Set(), bundled: new Set() };
  try {
    await build({
      ...withPlugins(base, [sharing(own, found)]),
      root: tmp,
      publicDir: false,
      logLevel: 'warn',
      define: { 'process.env.NODE_ENV': JSON.stringify('production') },
      build: {
        outDir: out,
        emptyOutDir: false,
        minify: true,
        lib: {
          entry: join(tmp, 'component.ts'),
          formats: ['es'],
          fileName: () => UI_FILE,
          cssFileName: UI_CSS_FILE.replace(/\.css$/, ''),
        },
        rolldownOptions: {
          output: {
            codeSplitting: false,
            paths: (id) => (isShared(id) ? sharedSpecifier(id) : id),
          },
        },
      },
    });
    await build({
      ...withPlugins(base, [onePage()]),
      root: tmp,
      base: './',
      publicDir: false,
      logLevel: 'warn',
      build: {
        outDir: out,
        emptyOutDir: false,
        minify: true,
        assetsInlineLimit: () => true,
        cssCodeSplit: false,
        modulePreload: false,
        rolldownOptions: {
          input: join(tmp, UI_HTML_FILE),
          output: { codeSplitting: false },
        },
      },
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return {
    shared: [...found.shared].sort(),
    bundled: [...found.bundled].sort(),
  };
};
