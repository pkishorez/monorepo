import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import type { Film } from '@kestack/film-toolkit';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    theme: { type: 'string' },
    sheet: { type: 'string' },
    at: { type: 'string' },
    from: { type: 'string' },
    to: { type: 'string' },
    samples: { type: 'string' },
    fps: { type: 'string' },
    short: { type: 'string', default: '720' },
  },
});
const here = join(import.meta.dirname, '..');
const server = await createServer({
  configFile: join(here, 'vite.config.ts'),
  root: here,
  logLevel: 'error',
  server: { port: 0, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});

const render = async (film: string, theme: string) => {
  const page = await browser.newPage();
  const failed = new Promise<never>((_, reject) => {
    page.on('pageerror', reject);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text());
  });
  const ask = new URLSearchParams({
    film,
    theme,
    short: values.short,
    ...(values.sheet ? { sheet: values.sheet } : {}),
    ...(values.at ? { at: values.at } : {}),
    ...(values.from ? { from: values.from } : {}),
    ...(values.to ? { to: values.to } : {}),
    ...(values.fps ? { fps: values.fps } : {}),
    ...(values.samples ? { samples: values.samples } : {}),
  });
  const started = performance.now();
  const saved = page.waitForEvent('download', { timeout: 0 });
  await page.goto(`${server.resolvedUrls?.local[0]}render.html?${ask}`);
  const telling = setInterval(() => {
    page.title().then(
      (share) => console.log(`${film} ${share}`),
      () => {},
    );
  }, 30_000);
  const file = await Promise.race([saved, failed]).finally(() =>
    clearInterval(telling),
  );
  const out =
    values.sheet || values.at
      ? join(here, 'out', `${film}-${theme}.jpg`)
      : join(here, 'public/films', `${film}-${theme}.mp4`);
  await file.saveAs(out);
  await page.close();
  const seconds = (performance.now() - started) / 1000;
  console.log(`${out} in ${seconds.toFixed(1)} s`);
};

try {
  const { FILMS } = (await server.ssrLoadModule('/films/index.ts')) as {
    readonly FILMS: Readonly<Record<string, Film>>;
  };
  const films = positionals.length ? positionals : Object.keys(FILMS);
  const themes = values.theme ? [values.theme] : ['light', 'dark'];
  for (const film of films)
    for (const theme of themes) await render(film, theme);
} finally {
  await browser.close();
  await server.close();
}
