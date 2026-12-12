import {
  existsSync,
  mkdirSync,
  mkdtempSync,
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

export const UI_ENTRIES = ['src/ui/index.tsx', 'src/ui/index.ts'] as const;

const UI_STYLES = 'src/ui/styles.css';

const VITE_CONFIG = 'vite.config.ts';

const KIT_UI = dirname(
  fileURLToPath(import.meta.resolve('@kestack/connect-plugin/ui')),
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

const TAILWIND = createRequire(import.meta.url).resolve(
  'tailwindcss/index.css',
);

const INTER = '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2';

const NOT_FOR_PLUGINS = ['src/pwa', 'src/app'];

const interOf = (tmp: string, webPlatform: string) => {
  const file = createRequire(join(webPlatform, 'package.json')).resolve(INTER);
  return `@font-face {
  font-family: 'Inter Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url(${quoted(relative(tmp, file))}) format('woff2-variations');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}`;
};

const themeOf = (tmp: string, root: string) => {
  const webPlatform = webPlatformOf(root);
  if (webPlatform === null)
    return [`@import ${quoted(relative(tmp, TAILWIND))};`];
  return [
    `@layer ui-sdk;`,
    `@import ${quoted(relative(tmp, TAILWIND))};`,
    `@import '@kestack/web-platform/ui/foundations.css';`,
    ...NOT_FOR_PLUGINS.map(
      (folder) =>
        `@source not ${quoted(relative(tmp, join(webPlatform, folder)))};`,
    ),
    interOf(tmp, webPlatform),
  ];
};

const PAGE = `@layer base {
  :root {
    --hairline: 1px;
  }
  @media (min-resolution: 2dppx) {
    :root {
      --hairline: 0.5px;
    }
  }
  html {
    color-scheme: light dark;
    overflow: hidden;
    overscroll-behavior: none;
    -webkit-tap-highlight-color: transparent;
  }
  body {
    @apply bg-background text-foreground antialiased;
    font-synthesis: none;
    overflow: hidden;
  }
}`;

const NEVER_DRAWN = [
  'server.ts',
  'server',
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
    `@source ${quoted(relative(tmp, KIT_UI))};`,
  ];
};

const ownStyles = (tmp: string, root: string) =>
  existsSync(join(root, UI_STYLES))
    ? [`@import ${quoted(relative(tmp, join(root, UI_STYLES)))};`]
    : [];

export const componentCss = (tmp: string, root: string) =>
  [
    ...themeOf(tmp, root),
    ...sources(tmp, root),
    ...ownStyles(tmp, root),
    PAGE,
    '',
  ].join('\n');

const componentEntry = (entry: string) =>
  [
    `import './component.css';`,
    `export { default } from ${quoted(entry)};`,
    '',
  ].join('\n');

const baseOf = (root: string): InlineConfig => {
  const configFile = join(root, VITE_CONFIG);
  return existsSync(configFile)
    ? { configFile }
    : { configFile: false, ...pluginVite() };
};

export const uiEntryOf = (root: string): string | null =>
  UI_ENTRIES.map((entry) => join(root, entry)).find((entry) =>
    existsSync(entry),
  ) ?? null;

export const buildUi = async (options: {
  readonly root: string;
  readonly out: string;
}): Promise<void> => {
  const { root, out } = options;
  const entry = uiEntryOf(root);
  if (entry === null)
    throw new Error(`${root} has no ${UI_ENTRIES.join(' or ')}`);
  mkdirSync(join(root, 'dist'), { recursive: true });
  const tmp = mkdtempSync(join(root, 'dist', '.connect-plugin-'));
  writeFileSync(join(tmp, 'component.css'), componentCss(tmp, root));
  writeFileSync(join(tmp, 'component.ts'), componentEntry(entry));
  const base = baseOf(root);
  const mode = process.env['NODE_ENV'];
  const from = process.cwd();
  process.env['NODE_ENV'] = 'production';
  process.chdir(root);
  try {
    await build({
      ...base,
      root: tmp,
      mode: 'production',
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
    process.chdir(from);
    if (mode === undefined) delete process.env['NODE_ENV'];
    else process.env['NODE_ENV'] = mode;
    rmSync(tmp, { recursive: true, force: true });
  }
};
