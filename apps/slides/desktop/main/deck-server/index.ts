// The Deck Server the app runs: plain files from each Deck's dist/, the list of Decks,
// and a stream that says when the list changes. It never compiles anything: a Deck
// plays only once `deck build` has written it (see decks/tool/).
import { watch, type FSWatcher } from 'node:fs';
import { readFile } from 'node:fs/promises';
import {
  createServer,
  type Server,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import type { Plugin } from 'vite';
import { decksDir, listDecks, prepareDecks } from './folders.ts';

export { decksDir, listDecks, prepareDecks } from './folders.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

const send = (
  response: ServerResponse,
  status: number,
  body: string | Buffer,
  type = 'text/plain; charset=utf-8',
) => {
  response.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-cache',
    'access-control-allow-origin': '*',
  });
  response.end(body);
};

const unbuilt = (id: string) => `<!doctype html>
<html lang="en"><body style="margin:0;height:100vh;display:grid;place-items:center;background:#111214;color:#a1a1aa;font:500 28px system-ui">
<p>${id.replace(/[<&]/g, '')} is not built yet. Run <code style="color:#f4f4f5">./deck build ${id.replace(/[<&]/g, '')}</code> in the Decks folder.</p>
</body></html>`;

const serve = async (
  root: string,
  request: IncomingMessage,
  response: ServerResponse,
) => {
  const url = new URL(request.url ?? '/', 'http://deck');
  const found = /^\/deck\/([^/]+)(\/.*)?$/.exec(url.pathname);
  if (found === null) return send(response, 404, 'Not found');
  const id = decodeURIComponent(found[1]!);
  if (found[2] === undefined) {
    response.writeHead(301, { location: `/deck/${found[1]}/${url.search}` });
    return response.end();
  }
  if (id.startsWith('.') || id.includes(sep))
    return send(response, 404, 'Not found');
  const dist = normalize(join(root, id, 'dist') + sep);
  const rest = decodeURIComponent(found[2]);
  const file = normalize(
    join(dist, rest.endsWith('/') ? `${rest}index.html` : rest),
  );
  if (!file.startsWith(dist)) return send(response, 404, 'Not found');
  try {
    const body = await readFile(file);
    return send(
      response,
      200,
      body,
      TYPES[extname(file)] ?? 'application/octet-stream',
    );
  } catch {
    if (extname(file) === '.html')
      return send(response, 404, unbuilt(id), TYPES['.html']);
    return send(response, 404, 'Not found');
  }
};

const listen = (server: Server, port: number) =>
  new Promise<number>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject);
      const address = server.address();
      resolve(
        typeof address === 'object' && address !== null ? address.port : port,
      );
    });
  });

/**
 * Serves the built Decks in `root` on localhost. `tools` is the repo's apps/slides,
 * written into the Decks folder for agents; null when the app has no repo beside it.
 */
export const startDeckServer = async ({
  port = 4720,
  root = decksDir(),
  tools = null,
}: {
  readonly port?: number;
  readonly root?: string;
  readonly tools?: string | null;
} = {}): Promise<DeckServer> => {
  prepareDecks(root, tools);
  const listeners = new Set<ServerResponse>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const changed = (_: string, file: string | null) => {
    // The Vite cache and the build's scratch files sit under .slides; they never change the list.
    if (file?.startsWith(`.slides${sep}`) || file === '.slides') return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const decks = JSON.stringify(listDecks(root));
      for (const listener of listeners) listener.write(`data: ${decks}\n\n`);
    }, 150);
  };
  let watcher: FSWatcher | undefined;
  try {
    watcher = watch(root, { recursive: true }, changed);
  } catch {
    // No watching: the list stays as it was when the app opened.
  }
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://deck');
    if (pathname === '/__slides/decks')
      return send(
        response,
        200,
        JSON.stringify(listDecks(root)),
        'application/json',
      );
    if (pathname === '/__slides/decks/events') {
      response.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
        'access-control-allow-origin': '*',
      });
      response.write(`data: ${JSON.stringify(listDecks(root))}\n\n`);
      listeners.add(response);
      request.on('close', () => listeners.delete(response));
      return;
    }
    void serve(root, request, response);
  });
  const listening = await listen(server, port).catch(() => listen(server, 0));
  return {
    origin: `http://127.0.0.1:${listening}`,
    root,
    close: () =>
      new Promise<void>((done) => {
        watcher?.close();
        for (const listener of listeners) listener.end();
        server.close(() => done());
      }),
  };
};

/**
 * Starts the Deck Server beside `vite dev` for the browser build. The desktop app
 * starts its own (SLIDES_DECK_SERVER=outside) and tells the page through the bridge.
 */
export const deckServer = (tools: string): Plugin => {
  let started: DeckServer | undefined;
  const blank = { define: { __DECK_ORIGIN__: '""', __DECKS_DIR__: '""' } };
  return {
    name: 'slides:deck-server',
    async config(_, { command }) {
      if (
        command === 'build' ||
        process.env['SLIDES_DECK_SERVER'] === 'outside'
      )
        return blank;
      started ??= await startDeckServer({ tools });
      return {
        define: {
          __DECK_ORIGIN__: JSON.stringify(started.origin),
          __DECKS_DIR__: JSON.stringify(started.root),
        },
      };
    },
    configureServer(server) {
      server.httpServer?.once('close', () => void started?.close());
    },
  };
};

export type { DeckEntry } from './folders.ts';

export interface DeckServer {
  readonly origin: string;
  readonly root: string;
  readonly close: () => Promise<void>;
}
