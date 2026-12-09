import { describe, expect, it } from 'vitest';
import type { PageBuild } from '../build.ts';
import { pageServer, type PageEnv } from '../serve.ts';

const BUILD: PageBuild = {
  script: '/assets/plugin-page-abc.js',
  styles: ['/assets/plugin-page-abc.css'],
  preloads: ['/assets/shared-def.js'],
  head: [],
};

const PAGE = 'todos-plugin.kishore.app';

const CATALOG = JSON.stringify({
  todos: { hash: 'a'.repeat(64), title: 'To-dos' },
});

const served = pageServer(BUILD);

const assets: NonNullable<PageEnv['ASSETS']> = {
  fetch: (request) =>
    Promise.resolve(
      new URL(request.url).pathname === '/assets/plugin-page-abc.js'
        ? new Response('export {}', {
            headers: { 'content-type': 'text/javascript' },
          })
        : new Response('Not found', { status: 404 }),
    ),
};

const ENV: PageEnv = { ASSETS: assets, CATALOG };

const forwarded = (path: string, page = PAGE, init: RequestInit = {}) =>
  served(
    new Request(`https://connect.kishore.app/plugin-page${path}`, {
      ...init,
      headers: { 'ke-connect-page': page },
    }),
    ENV,
  );

describe('servePage', () => {
  it('draws the shell for any route of the page, linking the build', async () => {
    for (const path of ['', '/', '/list/today']) {
      const response = await forwarded(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe(
        'text/html; charset=utf-8',
      );
      expect(response.headers.get('cache-control')).toBe('no-cache');
      expect(response.headers.get('content-security-policy')).toBe(
        "frame-ancestors 'self' https://connect.kishore.app",
      );
      const html = await response.text();
      expect(html.startsWith('<!doctype html>')).toBe(true);
      expect(html).toContain('<title>To-dos</title>');
      expect(html).toContain(
        '<script type="module" src="/assets/plugin-page-abc.js">',
      );
      expect(html).toContain('href="/assets/plugin-page-abc.css"');
      expect(html).toContain(
        'rel="modulepreload" href="/assets/shared-def.js"',
      );
      expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
      expect(html).toContain('<div id="root"></div>');
    }
  });

  it('answers the page host itself, without the prefix', async () => {
    const response = await served(new Request(`https://${PAGE}/`), ENV);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<title>To-dos</title>');
  });

  it('names a page by its Plugin when the Catalog does not', async () => {
    const own = await forwarded('/', 'my-notes-plugin.kishore.app');
    expect(await own.text()).toContain('<title>My Notes</title>');
  });

  it('serves one of Yours on its tagged host, named by its Plugin and not by an Official one', async () => {
    const tagged = await forwarded('/', 'todos--0a1b2c3d4e-plugin.kishore.app');
    expect(tagged.status).toBe(200);
    expect(await tagged.text()).toContain('<title>Todos</title>');
    expect(tagged.headers.get('content-security-policy')).toBe(
      "frame-ancestors 'self' https://connect.kishore.app",
    );
  });

  it('serves no page on a host whose tag is not ten hex digits', async () => {
    const tagged = await forwarded('/', 'todos--0123-plugin.kishore.app');
    expect(tagged.status).toBe(404);
  });

  it('keeps hashed files for a year, and the rest fresh', async () => {
    const script = await forwarded('/assets/plugin-page-abc.js');
    expect(script.status).toBe(200);
    expect(script.headers.get('content-type')).toBe('text/javascript');
    expect(script.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(script.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await script.text()).toBe('export {}');
    const missing = await forwarded('/assets/gone.js');
    expect(missing.status).toBe(404);
  });

  it('serves the service worker, the manifest and the icon', async () => {
    const worker = await forwarded('/sw.js');
    expect(worker.headers.get('content-type')).toBe(
      'text/javascript; charset=utf-8',
    );
    expect(worker.headers.get('cache-control')).toBe('no-cache');
    const code = await worker.text();
    expect(code).toContain('/assets/plugin-page-abc.js');
    expect(code).toContain('/assets/shared-def.js');

    const manifest = await forwarded('/manifest.webmanifest');
    expect(manifest.headers.get('content-type')).toBe(
      'application/manifest+json',
    );
    expect(await manifest.json()).toMatchObject({
      name: 'To-dos',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      icons: [{ src: '/icon.svg', type: 'image/svg+xml' }],
    });

    const icon = await forwarded('/icon.svg');
    expect(icon.headers.get('content-type')).toBe('image/svg+xml');
    expect(await icon.text()).toContain('>T</text>');
  });

  it('finds nothing for an unknown host, a stray file or a path outside the prefix', async () => {
    expect((await forwarded('/', 'example.com')).status).toBe(404);
    expect(
      (await served(new Request('https://example.com/'), ENV)).status,
    ).toBe(404);
    expect((await forwarded('/favicon.ico')).status).toBe(404);
    const outside = await served(
      new Request('https://connect.kishore.app/rpc/reach', {
        headers: { 'ke-connect-page': PAGE },
      }),
      ENV,
    );
    expect(outside.status).toBe(404);
  });

  it('answers HEAD without a body, and refuses writes', async () => {
    const head = await forwarded('/', PAGE, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    const post = await forwarded('/', PAGE, { method: 'POST' });
    expect(post.status).toBe(405);
    expect(post.headers.get('allow')).toBe('GET, HEAD');
  });

  it('varies on the page it was asked for', async () => {
    const response = await forwarded('/');
    expect(response.headers.get('vary')).toBe('ke-connect-page');
  });
});
