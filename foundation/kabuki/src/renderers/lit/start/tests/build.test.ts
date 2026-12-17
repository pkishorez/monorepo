import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createBuilder } from 'vite';
import type { Plugin } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import type { CdnWorker } from '../../../../shared/start/render/cloudflare.ts';
import { cloudflare, start } from '../vite.ts';

const root = fileURLToPath(new URL('./fixture', import.meta.url));
const source = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'kabuki-lit-start-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const alias = [
  {
    find: /^@kestack\/kabuki\/lit\/start$/,
    replacement: path.join(source, 'public.ts'),
  },
  {
    find: /^@kestack\/kabuki\/lit\/start\/server$/,
    replacement: path.join(source, 'server.ts'),
  },
];

const build = async (
  name: string,
  plugins: Array<Plugin>,
  worker: object = {},
) => {
  const outDir = path.join(temp, name);
  const builder = await createBuilder({
    root,
    configFile: false,
    logLevel: 'error',
    cacheDir: path.join(temp, `${name}-cache`),
    resolve: { alias },
    build: { outDir },
    environments: {
      kabuki_render: { build: { outDir: path.join(temp, `${name}-render`) } },
      ...worker,
    },
    plugins,
  });
  await builder.buildApp();
  return { outDir, builder };
};

describe('vite build', () => {
  it('writes each page, and sends the browser nothing of the server or of another renderer', async () => {
    const { outDir } = await build('site', [...start()]);
    const read = (file: string) =>
      readFileSync(path.join(outDir, file), 'utf8');
    expect(read('blog/one.html')).toContain(
      '<h2 title="&lt;one&gt;"><!--lit-part-->&lt;one&gt;<!--/lit-part--></h2>',
    );
    expect(read('index.html')).toContain('<a href="/blog/one">one</a>');
    expect(read('_shell.html')).toContain('<p>loading</p>');
    const scripts = readdirSync(path.join(outDir, 'assets'))
      .filter((file) => file.endsWith('.js'))
      .map((file) => read(`assets/${file}`))
      .join('\n');
    expect(scripts).not.toMatch(/parse5|LitElement|react/i);
  }, 120_000);

  it('builds a CDN Worker that draws with no DOM, though it resolves as a browser does', async () => {
    const { builder } = await build('cdn', [...start({ cdn: cloudflare() })], {
      worker: {
        consumer: 'server',
        resolve: {
          noExternal: true,
          conditions: ['workerd', 'worker', 'module', 'browser'],
        },
        build: {
          outDir: path.join(temp, 'worker'),
          rolldownOptions: {
            input: { worker: 'virtual:kabuki/start/cdn' },
            output: { codeSplitting: false, entryFileNames: 'worker.mjs' },
          },
        },
      },
    });
    await builder.build(builder.environments['worker']!);
    const file = path.join(temp, 'worker/worker.mjs');
    expect(readFileSync(file, 'utf8')).not.toMatch(/from ?["']node:/);
    const { default: worker } = (await import(
      /* @vite-ignore */ pathToFileURL(file).href
    )) as { readonly default: CdnWorker };
    Object.assign(globalThis, {
      caches: {
        default: { match: async () => undefined, put: async () => {} },
      },
    });
    const served = await worker.fetch(new Request('https://x.test/blog/one'), {
      ASSETS: {
        fetch: async (request) =>
          new URL(request.url).pathname === '/_kabuki/start.json'
            ? Response.json({
                base: '/',
                entry: { script: '/entry.js', styles: [], preloads: [] },
                views: {},
              })
            : new Response('', { status: 404 }),
      },
    });
    expect(await served.text()).toContain('&lt;one&gt;');
  }, 120_000);
});
