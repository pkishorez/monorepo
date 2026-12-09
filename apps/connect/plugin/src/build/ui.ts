import {
  existsSync,
  mkdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type InlineConfig, type Plugin } from 'vite';
import {
  SHARED_MODULES,
  SHARED_SCHEME,
  type SharedModule,
  sharedSpecifier,
  UI_CSS_FILE,
  UI_FILE,
} from '../contract/index.js';
import { pluginVite } from './vite.js';

export const UI_ENTRY = 'src/ui/page.tsx';

export const UI_STYLES = 'src/ui/styles.css';

export const VITE_CONFIG = 'vite.config.ts';

export const SHELL = fileURLToPath(new URL('../kit/shell', import.meta.url));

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
    `@source ${quoted(relative(tmp, SHELL))};`,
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

export const baseOf = (root: string): InlineConfig => {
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
}): Promise<BuiltUi> => {
  const { root, out, own } = options;
  const tmp = join(root, 'dist', '.connect-plugin');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'component.css'), componentCss(tmp, root));
  writeFileSync(join(tmp, 'component.ts'), componentEntry(root));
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
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return {
    shared: [...found.shared].sort(),
    bundled: [...found.bundled].sort(),
  };
};
