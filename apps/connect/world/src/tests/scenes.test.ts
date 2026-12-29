import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { Browser } from 'playwright-core';
import { build, preview } from 'vite';
import type { PreviewServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import { world } from '../world.ts';

const ROOT = join(import.meta.dirname, '../..');
const PICTURES = join(ROOT, 'dist/pictures');

let site: PreviewServer;
let browser: Browser;

beforeAll(async () => {
  await build({ root: ROOT, logLevel: 'warn' });
  await mkdir(PICTURES, { recursive: true });
  site = await preview({
    root: ROOT,
    logLevel: 'warn',
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  browser = await chromium.launch({ channel: 'chrome' });
}, 120_000);

afterAll(async () => {
  await browser?.close();
  await site?.close();
});

const addressOf = (id: string) => {
  const url = new URL('/scene.html', site.resolvedUrls?.local[0]);
  url.searchParams.set('id', id);
  return url.href;
};

const scenes = Scene.list(world);

const parents = new Set(scenes.map(({ parent }) => parent));

const lastScenes = scenes.filter(({ id }) => !parents.has(id));

describe.concurrent('Connect scenes', () => {
  for (const { id } of lastScenes)
    it(
      id,
      async () => {
        const page = await browser.newPage({
          viewport: { width: 1280, height: 800 },
        });
        const errors: Array<string> = [];
        page.on('pageerror', ({ message }) => errors.push(message));
        await page.goto(addressOf(id));
        await page.waitForFunction('document.title !== "Playing…"');
        const picture = await page.screenshot({ animations: 'disabled' });
        await writeFile(
          join(PICTURES, `${id.replaceAll('/', ' ')}.png`),
          picture,
        );
        const outcome = await page.title();
        await page.close();
        expect({ outcome, errors }).toEqual({ outcome: 'Passed', errors: [] });
      },
      40_000,
    );
});
