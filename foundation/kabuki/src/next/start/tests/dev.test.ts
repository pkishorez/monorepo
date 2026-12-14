import { rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { start } from '../vite.ts';

const root = fileURLToPath(new URL('./fixture', import.meta.url));
const source = fileURLToPath(new URL('../../..', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'kabuki-start-dev-'));

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'silent',
  cacheDir: temp,
  server: { port: 0, strictPort: false, ws: false },
  resolve: {
    alias: [
      {
        find: /^@kestack\/kabuki\/next\/start$/,
        replacement: path.join(source, 'next/start/public.ts'),
      },
      {
        find: /^@kestack\/kabuki\/next\/start\/static$/,
        replacement: path.join(source, 'next/start/static.ts'),
      },
    ],
  },
  plugins: [start()],
});
await server.listen();
const origin = server.resolvedUrls!.local[0]!.replace(/\/$/, '');

afterAll(async () => {
  await server.close();
  rmSync(temp, { recursive: true, force: true });
});

const get = (url: string, accept = 'text/html') =>
  fetch(`${origin}${url}`, { headers: { accept } });

describe('vite dev', () => {
  it('answers every page with the Shell, through transformIndexHtml', async () => {
    for (const url of ['/', '/blog/hello', '/nowhere?x=1']) {
      const response = await get(url);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('text/html');
      const html = await response.text();
      expect(html).toContain('<p class="splash">Loading…</p>');
      expect(html).toContain('/@vite/client');
      expect(html).toContain(
        '<script type="module" src="/@id/__x00__virtual:kabuki/start/client">',
      );
      expect(html).not.toContain('__kabuki_data__');
    }
  }, 60_000);

  it('serves the client entry, which boots the app', async () => {
    const response = await get(
      '/@id/__x00__virtual:kabuki/start/client',
      '*/*',
    );
    expect(response.status).toBe(200);
    const code = await response.text();
    expect(code).toContain('boot');
    expect(code).toContain('app.tsx');
  }, 60_000);

  it('makes Static Data from static.server.ts, 404 where there is none', async () => {
    const post = await get('/_data/blog/hello.json', 'application/json');
    expect(post.status).toBe(200);
    expect(await post.json()).toEqual({
      title: 'Hello',
      body: 'The first post.',
    });
    expect((await get('/_data/blog.json', '*/*')).status).toBe(200);
    expect((await get('/_data/blog/nope.json', '*/*')).status).toBe(404);
    expect((await get('/_data/nowhere.json', '*/*')).status).toBe(404);
  }, 60_000);

  it('leaves files and modules to Vite', async () => {
    const icon = await get('/favicon.svg', '*/*');
    expect(icon.status).toBe(200);
    expect(await icon.text()).toContain('<svg');
    const module = await get('/src/routes.ts', '*/*');
    expect(await module.text()).toContain('Router.define');
  });
});
