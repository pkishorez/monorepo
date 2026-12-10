// The toolchain agents use to make Decks: a dev server with hot reload for checking a
// Deck in a browser, and a build that writes the finished Deck the Slides app plays.
// It runs from the repo only; the app itself never compiles a Deck.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, sep } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { build, createServer, type InlineConfig, type Plugin } from 'vite';
import { appDir, listDecks } from '../../desktop/main/deck-server/folders.ts';

const kitDir = join(appDir, 'decks', 'kit');

const inside = (folder: string, file: string) => {
  const path = relative(folder, file);
  return path !== '' && !path.startsWith('..') && !path.startsWith(sep);
};

const isBare = (id: string) =>
  !id.startsWith('.') &&
  !id.startsWith('/') &&
  !id.startsWith('\0') &&
  !id.includes(':');

// The Decks folder has no node_modules: bare imports from a Deck resolve from this app.
const fromTheApp = (root: string): Plugin => ({
  name: 'slides:from-the-app',
  enforce: 'pre',
  async resolveId(id, importer, options) {
    if (id === '@slides/kit') return join(kitDir, 'index.ts');
    if (importer === undefined || !isBare(id)) return null;
    const cleaned = importer.split('?')[0]!;
    if (!inside(root, cleaned)) return null;
    return this.resolve(id, join(appDir, 'index.html'), {
      ...options,
      skipSelf: true,
    });
  },
});

const own = (root: string) => {
  if (!existsSync(root))
    throw new Error(
      `${root} does not exist. Open the Slides app once, or pass --root.`,
    );
};

const find = (root: string, id: string) => {
  if (!existsSync(join(root, id, 'deck.ts')))
    throw new Error(`No deck named ${id} in ${root} (it needs a deck.ts).`);
};

const styles = (root: string, sources: ReadonlyArray<string>) => {
  const folder = join(root, '.slides');
  mkdirSync(folder, { recursive: true });
  const file = join(folder, 'styles.css');
  writeFileSync(
    file,
    [
      `@import "${join(appDir, 'node_modules', 'tailwindcss', 'index.css')}";`,
      ...[...sources, kitDir].map((source) => `@source "${source}";`),
      '',
    ].join('\n'),
  );
  return file;
};

const page = (id: string, css: string, deck: string, prefix: string) =>
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${id}</title>
    <link rel="stylesheet" href="${prefix}${css}" />
  </head>
  <body>
    <div id="deck"></div>
    <script type="module">
      import { mount } from '${prefix}${join(kitDir, 'player', 'index.tsx')}';
      import deck from '${prefix}${deck}';
      mount(deck, ${JSON.stringify(id)});
    </script>
  </body>
</html>
`;

const shared = (root: string): InlineConfig => ({
  configFile: false,
  cacheDir: join(root, '.slides', 'vite'),
  logLevel: 'warn',
  clearScreen: false,
  plugins: [fromTheApp(root), tailwindcss(), viteReact()],
  resolve: { dedupe: ['react', 'react-dom', 'three', 'motion'] },
});

/** Writes `<root>/<id>/dist`: the Deck as plain files, ready for the Slides app. */
export const buildDeck = async (root: string, id: string) => {
  own(root);
  find(root, id);
  const entry = join(root, '.slides', 'build', id);
  rmSync(entry, { recursive: true, force: true });
  mkdirSync(entry, { recursive: true });
  writeFileSync(
    join(entry, 'index.html'),
    page(id, styles(root, [join(root, id)]), join(root, id, 'deck.ts'), ''),
  );
  try {
    await build({
      ...shared(root),
      root: entry,
      base: './',
      build: {
        outDir: join(root, id, 'dist'),
        emptyOutDir: true,
        reportCompressedSize: false,
        chunkSizeWarningLimit: 8000,
      },
    });
  } finally {
    rmSync(entry, { recursive: true, force: true });
  }
  return join(root, id, 'dist');
};

/** A Vite dev server with hot reload over every Deck, for checking one in a browser. */
export const devDecks = async (root: string, port = 4711) => {
  own(root);
  const css = styles(root, [root]);
  const server = await createServer({
    ...shared(root),
    root: appDir,
    appType: 'custom',
    optimizeDeps: {
      include: [
        'react',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-dom/client',
        'motion/react',
        'three',
        '@react-three/fiber',
        'shiki',
      ],
      entries: [],
    },
    server: {
      port,
      strictPort: false,
      host: '127.0.0.1',
      fs: { allow: [appDir, root, join(appDir, '..', '..', 'node_modules')] },
    },
    plugins: [
      ...(shared(root).plugins ?? []),
      {
        name: 'slides:deck-pages',
        configureServer(dev) {
          dev.middlewares.use(async (request, response, next) => {
            const url = new URL(request.url ?? '/', 'http://deck');
            const found = /^\/deck\/([^/]+)\/?$/.exec(url.pathname);
            if (found === null) return next();
            const id = decodeURIComponent(found[1]!);
            if (!existsSync(join(root, id, 'deck.ts'))) {
              response.statusCode = 404;
              return response.end(`No deck named ${id}`);
            }
            response.setHeader('content-type', 'text/html');
            response.end(
              await dev.transformIndexHtml(
                request.url ?? '/',
                page(id, css, join(root, id, 'deck.ts'), '/@fs'),
              ),
            );
          });
        },
      },
    ],
  });
  await server.listen();
  const address = server.httpServer?.address();
  const listening =
    typeof address === 'object' && address !== null ? address.port : port;
  return {
    origin: `http://127.0.0.1:${listening}`,
    close: () => server.close(),
  };
};

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'deck';

/** Copies the starter into a new Deck folder named after `name`, and returns its id. */
export const newDeck = (root: string, name: string) => {
  own(root);
  const base = slugOf(name);
  let id = base;
  for (let at = 2; existsSync(join(root, id)); at += 1) id = `${base}-${at}`;
  const target = join(root, id);
  cpSync(join(appDir, 'decks', 'samples', '_starter'), target, {
    recursive: true,
  });
  const deckFile = join(target, 'deck.ts');
  writeFileSync(
    deckFile,
    readFileSync(deckFile, 'utf8').replace(
      /title:\s*'[^']*'/,
      `title: ${JSON.stringify(name.trim() || id)}`,
    ),
  );
  return id;
};

export const deckIds = (root: string) =>
  listDecks(root)
    .map((deck) => deck.id)
    .filter((id) => !id.startsWith('_'));
