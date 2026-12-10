import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.map': 'application/json',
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
 * Serves the built Library, Control and Stage from `folder` on localhost.
 * Every path that isn't a file gets index.html, so the app's routes load.
 * Tries `port` first so the origin, and what the page keeps in localStorage, stays the same.
 */
export const serveUi = async (folder: string, port = 4710) => {
  const root = normalize(folder + sep);
  const server = createServer((request, response) => {
    const path = decodeURIComponent(
      new URL(request.url ?? '/', 'http://x').pathname,
    );
    const file = normalize(join(root, path));
    const send = (body: Buffer, type: string) => {
      response.writeHead(200, {
        'content-type': type,
        'cache-control': 'no-cache',
      });
      response.end(body);
    };
    const index = () =>
      readFile(join(root, 'index.html')).then(
        (body) => send(body, TYPES['.html']!),
        () => {
          response.writeHead(500);
          response.end('The app was built without its pages.');
        },
      );
    if (!file.startsWith(root) || extname(file) === '') return void index();
    readFile(file).then(
      (body) => send(body, TYPES[extname(file)] ?? 'application/octet-stream'),
      () => {
        response.writeHead(404);
        response.end();
      },
    );
  });
  const listening = await listen(server, port).catch(() => listen(server, 0));
  return {
    origin: `http://127.0.0.1:${listening}`,
    close: () => server.close(),
  };
};
