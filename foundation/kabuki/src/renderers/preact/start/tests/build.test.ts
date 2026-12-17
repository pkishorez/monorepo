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
const source = fileURLToPath(new URL('../..', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'kabuki-preact-'));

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
        find: /^@kestack\/kabuki\/preact\/start$/,
        replacement: path.join(source, 'start/public.ts'),
      },
      {
        find: /^@kestack\/kabuki\/preact\/start\/server$/,
        replacement: path.join(source, 'start/server.ts'),
      },
    ],
  },
});

describe('vite build', () => {
  it('writes the Shell and every page as Preact draws them, with no React in what the browser loads', async () => {
    const outDir = path.join(temp, 'site');
    const bundled: Array<string> = [];
    const builder = await createBuilder({
      ...config('site'),
      build: { outDir },
      environments: {
        kabuki_render: { build: { outDir: path.join(temp, 'render') } },
      },
      plugins: [
        start(),
        {
          name: 'bundled',
          moduleParsed: ({ id }) => void bundled.push(id),
        },
      ],
    });
    await builder.buildApp();
    const read = (file: string) =>
      readFileSync(path.join(outDir, file), 'utf8');
    const page = read('blog/hello.html');
    expect(page).toMatch(/^<!doctype html><html lang="en" class="fixture">/);
    expect(page).toContain('<meta charset="utf-8"/>');
    expect(page).toContain('<title>Hello</title>');
    expect(page).toMatch(/<div id="root">.*<article>Hello<\/article>/s);
    expect(page).toContain('"title":"Hello"');
    expect(read('lab.html')).toContain('<p>the lab</p>');
    expect(read('_shell.html')).toContain(
      '<div id="root"><p class="splash">Loading…</p></div>',
    );
    expect(readdirSync(path.join(outDir, 'assets')).length).toBeGreaterThan(1);
    expect(bundled.some((id) => id.includes('/preact/'))).toBe(true);
    expect(
      bundled.filter((id) => /\/node_modules\/(react|react-dom)\//.test(id)),
    ).toEqual([]);
  }, 120_000);
});

describe('vite dev', () => {
  it('answers a page with the Shell, and serves the entry that boots it', async () => {
    const server = await createServer({
      ...config('dev'),
      server: { port: 0, strictPort: false, ws: false },
      plugins: [start()],
    });
    try {
      await server.listen();
      const origin = server.resolvedUrls!.local[0]!.replace(/\/$/, '');
      const page = await fetch(`${origin}/blog/hello`, {
        headers: { accept: 'text/html' },
      });
      expect(await page.text()).toContain('<p class="splash">Loading…</p>');
      const entry = await fetch(
        `${origin}/@id/__x00__virtual:kabuki/start/client`,
      );
      expect(await entry.text()).toContain('boot');
    } finally {
      await server.close();
    }
  }, 60_000);
});
