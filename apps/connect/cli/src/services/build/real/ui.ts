import {
  existsSync,
  mkdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type InlineConfig } from 'vite';
import { UI_CSS_FILE, UI_FILE } from '@kestack/connect-protocol/package';
import { pluginVite } from './vite.js';

export const UI_ENTRY = 'src/ui/index.tsx';

const UI_STYLES = 'src/ui/styles.css';

const VITE_CONFIG = 'vite.config.ts';

const SHELL = join(
  dirname(fileURLToPath(import.meta.resolve('@kestack/connect-plugin/ui'))),
  'shell',
);

const TAILWIND_UTILITIES = createRequire(import.meta.url).resolve(
  'tailwindcss/utilities.css',
);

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
    `@import ${quoted(TAILWIND_UTILITIES)} layer(utilities) source(none);`,
    ...sources(tmp, root),
    `@source ${quoted(relative(tmp, SHELL))};`,
    ...notWebPlatform(tmp, root),
    ...ownStyles(tmp, root),
    '',
  ].join('\n');

const NEVER_DRAWN = [
  'server.ts',
  'tables.ts',
  '**/tests',
  '**/*.test.ts',
  '**/*.test.tsx',
];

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

const baseOf = (root: string): InlineConfig => {
  const configFile = join(root, VITE_CONFIG);
  return existsSync(configFile)
    ? { configFile }
    : { configFile: false, ...pluginVite() };
};

export const hasUi = (root: string) => existsSync(join(root, UI_ENTRY));

export const buildUi = async (options: {
  readonly root: string;
  readonly out: string;
}): Promise<void> => {
  const { root, out } = options;
  const tmp = join(root, 'dist', '.connect-plugin');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'component.css'), componentCss(tmp, root));
  writeFileSync(join(tmp, 'component.ts'), componentEntry(root));
  const base = baseOf(root);
  try {
    await build({
      ...base,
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
          output: { codeSplitting: false },
        },
      },
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
};
