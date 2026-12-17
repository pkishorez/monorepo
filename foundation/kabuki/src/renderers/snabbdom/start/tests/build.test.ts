import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBuilder, createServer } from 'vite';
import type { InlineConfig } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { start } from '../vite.ts';

const root = fileURLToPath(new URL('./fixture', import.meta.url));
const source = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'kabuki-snabbdom-'));
afterAll(() => {
  rmSync(temp, { recursive: true, force: true });
  rmSync(path.join(root, 'node_modules'), { recursive: true, force: true });
});

const config = (name: string): InlineConfig => ({
  root,
  configFile: false,
  logLevel: 'silent',
  cacheDir: path.join(temp, `${name}-cache`),
  resolve: {
    alias: [
      {
        find: /^@kestack\/kabuki\/snabbdom\/start$/,
        replacement: path.join(source, 'public.ts'),
      },
      {
        find: /^@kestack\/kabuki\/snabbdom\/start\/server$/,
        replacement: path.join(source, 'server.ts'),
      },
      {
        find: /^@kestack\/kabuki\/pwa\/worker$/,
        replacement: path.join(root, 'src/fake-worker.js'),
      },
    ],
  },
});

describe('vite build', () => {
  const outDir = path.join(temp, 'site');
  const built = createBuilder({
    ...config('site'),
    build: { outDir },
    environments: {
      kabuki_render: { build: { outDir: path.join(temp, 'render') } },
    },
    plugins: [
      start({ site: 'https://fixture.test', pwa: { name: 'Fixture' } }),
    ],
  }).then((builder) => builder.buildApp());
  const read = async (file: string) => {
    await built;
    return readFileSync(path.join(outDir, file), 'utf8');
  };

  it('draws a page into #root, with its Metadata, styles, Static Data and the entry script', async () => {
    const html = await read('blog/hello.html');
    expect(html.startsWith('<!doctype html><html lang="en"><head>')).toBe(true);
    expect(html).toContain('<title>Hello</title>');
    expect(html).toContain(
      '<meta name="description" content="About hello" data-kabuki="">',
    );
    expect(html).toContain('<link rel="icon" href="/favicon.svg">');
    expect(html).toContain('<h2>Hello</h2><p>The first post.</p>');
    expect(html).toMatch(/<link rel="stylesheet" href="\/assets\/[^"]+\.css"/);
    expect(html).toMatch(/<script type="module" src="\/assets\/[^"]+\.js">/);
    expect(
      JSON.parse(/id="__kabuki_data__">(.*?)<\/script>/s.exec(html)![1]!),
    ).toMatchObject({ path: '/blog/hello' });
  }, 120_000);

  it("links a lazy View's chunk on the page that draws it alone", async () => {
    const lab = await read('lab.html');
    expect(lab).toContain('<p class="lab">the lab</p>');
    expect(lab).toMatch(
      /rel="modulepreload" href="\/assets\/lab\.view-[^"]+\.js"/,
    );
    expect(await read('blog.html')).not.toMatch(/lab\.view-/);
  });

  it('writes the Shell with loading in #root, and a not-found page', async () => {
    expect(await read('_shell.html')).toContain(
      '<div id="root"><p class="splash">Loading…</p></div>',
    );
    expect(await read('404.html')).toContain('nothing at');
  });

  it('bundles no other view library', async () => {
    await built;
    const scripts = readdirSync(path.join(outDir, 'assets')).filter((file) =>
      file.endsWith('.js'),
    );
    for (const file of scripts)
      expect(await read(`assets/${file}`), file).not.toMatch(
        /react\.|preact|lit-html/,
      );
  });
});

describe('vite dev', () => {
  it('answers a page with the Shell, the entry and its Static Data', async () => {
    const server = await createServer({
      ...config('dev'),
      server: { port: 0, strictPort: false, ws: false },
      plugins: [start()],
    });
    await server.listen();
    try {
      const origin = server.resolvedUrls!.local[0]!;
      const ask = async (url: string, accept: string) =>
        (await fetch(new URL(url, origin), { headers: { accept } })).text();
      expect(await ask('/blog/hello', 'text/html')).toContain(
        '<p class="splash">Loading…</p>',
      );
      expect(
        await ask('/@id/__x00__virtual:kabuki/start/client', '*/*'),
      ).toContain('app.ts');
      expect(
        JSON.parse(await ask('/_data/blog/hello.json', 'application/json')),
      ).toMatchObject({ title: 'Hello' });
    } finally {
      await server.close();
    }
  }, 60_000);
});
