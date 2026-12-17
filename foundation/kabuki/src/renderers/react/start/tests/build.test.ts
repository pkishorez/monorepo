import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { Schema } from 'effect';
import { createBuilder } from 'vite';
import type { InlineConfig, Plugin } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { PagesManifest } from '../../../../shared/pwa/build/index.ts';
import { cloudflare, start } from '../vite.ts';
import type { StartOptions } from '../../../../shared/start/vite/index.ts';

const root = fileURLToPath(new URL('./fixture', import.meta.url));
const source = fileURLToPath(new URL('../..', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'kabuki-start-'));
afterAll(() => {
  rmSync(temp, { recursive: true, force: true });
  rmSync(path.join(root, 'node_modules'), { recursive: true, force: true });
});

export const aliases = [
  {
    find: /^@kestack\/kabuki\/react\/start$/,
    replacement: path.join(source, 'start/public.ts'),
  },
  {
    find: /^@kestack\/kabuki\/react\/start\/server$/,
    replacement: path.join(source, 'start/server.ts'),
  },
  {
    find: /^@kestack\/kabuki\/pwa\/worker$/,
    replacement: path.join(root, 'src/fake-worker.js'),
  },
];

const build = async (
  name: string,
  options: StartOptions,
  plugins: Array<Plugin> = [],
) => {
  const outDir = path.join(temp, name);
  const config: InlineConfig = {
    root,
    configFile: false,
    logLevel: 'warn',
    cacheDir: path.join(temp, `${name}-cache`),
    resolve: { alias: aliases },
    build: { outDir },
    environments: {
      kabuki_render: {
        build: { outDir: path.join(temp, `${name}-render`) },
      },
    },
    plugins: [start(options), ...plugins],
  };
  const builder = await createBuilder(config);
  await builder.buildApp();
  const read = (file: string) => readFileSync(path.join(outDir, file), 'utf8');
  const has = (file: string) => existsSync(path.join(outDir, file));
  return { outDir, read, has };
};

const site = build('site', {
  site: 'https://fixture.test',
  pwa: { name: 'Fixture' },
});

describe('vite build', () => {
  it('writes the App Shell, every static page and its Static Data once, and nothing it may not draw', async () => {
    const { has, read } = await site;
    for (const file of [
      '_shell.html',
      'index.html',
      'blog.html',
      'blog/hello.html',
      'blog/two%20words.html',
      'lab.html',
      'hidden.html',
      '_data/blog.json',
      '_data/blog/hello.json',
      '_data/blog/two%20words.json',
    ])
      expect(has(file), file).toBe(true);
    expect(has('settings.html')).toBe(false);
    expect(JSON.parse(read('_data/blog/hello.json'))).toEqual({
      title: 'Hello',
      body: 'The first post.',
    });
  }, 120_000);

  it('draws a page into #root, with its Metadata, styles, Static Data and the entry script', async () => {
    const { read, has } = await site;
    const html = read('blog/hello.html');
    expect(html.startsWith('<!doctype html><html lang="en">')).toBe(true);
    expect(html).toContain('<title>Hello</title>');
    expect(html).toContain(
      '<meta name="description" content="About hello" data-kabuki=""/>',
    );
    expect(html).toContain('<link rel="icon" href="/favicon.svg"/>');
    expect(html).toMatch(/<div id="root">.*<h2>Hello<\/h2>.*<\/div>/s);
    const style = /<link rel="stylesheet" href="(\/assets\/[^"]+\.css)"/.exec(
      html,
    )?.[1];
    expect(read(style!.slice(1))).toContain('.stamp{');
    const script = /<script type="module" src="(\/assets\/[^"]+\.js)">/.exec(
      html,
    )?.[1];
    expect(has(script!.slice(1))).toBe(true);
    const data = JSON.parse(
      /<script type="application\/json" id="__kabuki_data__">(.*?)<\/script>/s.exec(
        html,
      )![1]!,
    );
    expect(data).toEqual({
      path: '/blog/hello',
      data: {
        '/_data/blog.json': { posts: ['hello', 'two words'] },
        '/_data/blog/hello.json': { title: 'Hello', body: 'The first post.' },
      },
    });
  });

  it("links a lazy View's chunk and styles on the page that draws it", async () => {
    const { read } = await site;
    const html = read('lab.html');
    expect(html).toContain('the lab');
    const head = html.slice(0, html.indexOf('</head>'));
    const styles = [...head.matchAll(/rel="stylesheet" href="([^"]+)"/g)];
    expect(
      styles.some(([, href]) => read(href!.slice(1)).includes('teal')),
    ).toBe(true);
    expect(head).toMatch(
      /rel="modulepreload" href="\/assets\/lab\.view-[^"]+\.js"/,
    );
    expect(read('blog.html')).not.toMatch(/lab\.view-/);
  });

  it("writes the Shell with loading in #root, the root's Metadata and no Static Data", async () => {
    const { read } = await site;
    const shell = read('_shell.html');
    expect(shell).toContain('<title>Fixture</title>');
    expect(shell).not.toContain('Not found');
    expect(shell).toContain(
      '<div id="root"><p class="splash">Loading…</p></div>',
    );
    expect(shell).not.toContain('__kabuki_data__');
    expect(shell).toMatch(/<script type="module" src="\/assets\/[^"]+\.js">/);
    expect(read('index.html')).toContain('<h1>Welcome</h1>');
  });

  it('lists every static page in /_kabuki/pages.json', async () => {
    const { read } = await site;
    const manifest = Schema.decodeUnknownSync(PagesManifest)(
      JSON.parse(read('_kabuki/pages.json')),
    );
    expect(manifest).toMatchObject({
      version: 1,
      base: '/',
      shell: '/_shell.html',
      cdn: false,
    });
    expect(manifest.build).toMatch(/^[0-9a-f]{16}$/);
    const byPath = Object.fromEntries(
      manifest.pages.map((page) => [page.path, page]),
    );
    expect(Object.keys(byPath).sort()).toEqual([
      '/',
      '/blog',
      '/blog/hello',
      '/blog/two%20words',
      '/hidden',
      '/lab',
    ]);
    expect(byPath['/blog/hello']).toMatchObject({
      route: 'Blog.Post',
      html: '/blog/hello.html',
      data: ['/_data/blog.json', '/_data/blog/hello.json'],
      title: 'Hello',
      indexable: true,
    });
    expect(byPath['/']!.html).toBe('/index.html');
    expect(byPath['/hidden']!.indexable).toBe(false);
    expect(byPath['/blog/hello']!.hash).toMatch(/^[0-9a-f]{16}$/);
  });

  it('writes sitemap.xml with the indexable pages, robots.txt and one _headers', async () => {
    const { read } = await site;
    const sitemap = read('sitemap.xml');
    expect(sitemap).toContain('<loc>https://fixture.test/blog/hello</loc>');
    expect(sitemap).toContain('<loc>https://fixture.test/</loc>');
    expect(sitemap).not.toContain('hidden');
    expect(read('robots.txt')).toBe(
      'User-agent: *\nAllow: /\nSitemap: https://fixture.test/sitemap.xml\n',
    );
    const headers = read('_headers');
    expect(headers).toContain(
      '/assets/*\n  Cache-Control: public, max-age=31536000, immutable',
    );
    expect(headers).toContain('/_shell.html\n  Cache-Control: no-cache');
    expect(headers).toContain('/sw.js\n  Cache-Control: no-cache');
    expect(headers).toContain(
      '/_data/*\n  Cache-Control: public, max-age=0, must-revalidate',
    );
    expect(headers.match(/^\/sw\.js$/gm)).toHaveLength(1);
  });

  it('writes the not-found page to 404.html and the redirects to _redirects, for a host to answer what has no file', async () => {
    const { read } = await site;
    const lost = read('404.html');
    expect(lost).toContain('<title>Not found</title>');
    expect(lost).toContain('noindex');
    expect(lost).not.toContain('<h1>Welcome</h1>');
    expect(read('_redirects')).toBe(
      '# kabuki start: begin\n/posts/:slug /blog/:slug 308\n# kabuki start: end\n',
    );
  });

  it("precaches the Shell and the assets in sw.js, never a page or Static Data, and puts the PWA's Build ID in pages.json", async () => {
    const { read, outDir } = await site;
    const self: {
      info?: { buildId: string; precache: Array<{ url: string }> };
    } = {};
    runInNewContext(read('sw.js'), { self });
    const urls = self.info!.precache.map((entry) => entry.url);
    expect(urls).toContain('/_shell.html');
    expect(urls.some((url) => url.startsWith('/assets/'))).toBe(true);
    expect(
      urls.filter(
        (url) =>
          (url.endsWith('.html') && url !== '/_shell.html') ||
          url.includes('/_data/') ||
          url.includes('/_kabuki/'),
      ),
    ).toEqual([]);
    expect(JSON.parse(read('_kabuki/pages.json')).build).toBe(
      self.info!.buildId,
    );
    expect(read('manifest.webmanifest')).toContain('"name": "Fixture"');
    expect(readdirSync(outDir)).not.toContain('.vite');
  });
});

describe('vite build for a CDN', () => {
  const cdn = build('cdn', { cdn: cloudflare() });

  it('lists the pages for the CDN Worker to draw and writes none of them', async () => {
    const { has, read } = await cdn;
    expect(has('_shell.html')).toBe(true);
    expect(has('blog/hello.html')).toBe(false);
    expect(has('_data/blog.json')).toBe(false);
    expect(has('sw.js')).toBe(false);
    expect(has('404.html')).toBe(false);
    const manifest = JSON.parse(read('_kabuki/pages.json'));
    expect(manifest.cdn).toBe(true);
    expect(
      manifest.pages.find(
        (page: { path: string }) => page.path === '/blog/hello',
      ),
    ).toMatchObject({ html: '/blog/hello', hash: '' });
    expect(JSON.parse(read('_kabuki/start.json')).entry.script).toMatch(
      /^\/assets\//,
    );
    expect(read('robots.txt')).toBe('User-agent: *\nAllow: /\n');
  }, 120_000);
});

describe('vite build beside a host that builds a Worker', () => {
  it("builds the client, then leaves the host's Worker to the host, and writes no bundle of its own", async () => {
    const written: Array<string> = [];
    const host: Plugin = {
      name: 'host',
      sharedDuringBuild: true,
      config: (config) => ({
        environments: {
          ssr: {
            build: {
              outDir: path.join(temp, 'host-worker'),
              rolldownOptions: { input: path.join(root, 'src/posts.ts') },
            },
          },
        },
        ...(config.builder?.buildApp
          ? {}
          : {
              builder: {
                buildApp: async (builder) => {
                  for (const environment of Object.values(builder.environments))
                    if (!environment.isBuilt) await builder.build(environment);
                },
              },
            }),
      }),
      writeBundle() {
        written.push(this.environment.name);
      },
    };
    const { has } = await build('host', {}, [host]);
    expect(written).toEqual(['client', 'ssr']);
    expect(has('blog/hello.html')).toBe(true);
  }, 120_000);
});
