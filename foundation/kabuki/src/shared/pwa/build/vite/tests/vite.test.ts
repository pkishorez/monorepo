import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build, createBuilder, defaultClientConditions } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import type { WorkerBuildInfo } from '../../config/index.ts';
import type { PwaOptions } from '../../config/index.ts';
import { noPwa, type PwaExtras, type PwaWritten, pwa } from '../index.ts';
import { defaultEntrySource } from '../worker/index.ts';

const root = fileURLToPath(new URL('./fixture', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'kabuki-pwa-vite-'));
afterAll(() => rm(temp, { recursive: true, force: true }));

const app = {
  name: 'Fixture',
  manifest: {
    theme_color: '#123456',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
} as const;

const buildFixture = async (
  name: string,
  options: PwaOptions,
  withServer = false,
  at: { root: string; conditions?: Array<string>; base?: string } = { root },
  extras: PwaExtras = {},
) => {
  const outDir = join(temp, name);
  const server = withServer
    ? {
        builder: {},
        environments: {
          ssr: {
            build: {
              ssr: 'src/server.js',
              outDir: join(temp, `${name}-server`),
            },
          },
        },
      }
    : {};
  const builder = await createBuilder({
    configFile: false,
    root: at.root,
    ...(at.base === undefined ? {} : { base: at.base }),
    logLevel: 'silent',
    cacheDir: join(temp, `${name}-cache`),
    resolve: {
      alias: {
        '@kestack/kabuki/pwa/worker': join(root, 'src/fake-worker.js'),
      },
    },
    build: { outDir, assetsInlineLimit: 0, sourcemap: true },
    plugins: [pwa(options, extras)],
    ...server,
    ...(at.conditions === undefined
      ? {}
      : {
          environments: { client: { resolve: { conditions: at.conditions } } },
        }),
  });
  await builder.buildApp();
  const read = (path: string) => readFile(join(outDir, path), 'utf8');
  const runWorker = async () => {
    const self: Record<string, unknown> = {};
    runInNewContext(await read('sw.js'), { self });
    return self;
  };
  return { read, runWorker };
};

describe('pwa() build', () => {
  it('bundles virtual imports from an installed scoped package for SSR', async () => {
    const installedRoot = join(temp, 'installed');
    const packageRoot = join(installedRoot, 'node_modules/@kestack/kabuki');
    await mkdir(packageRoot, { recursive: true });
    await writeFile(
      join(packageRoot, 'package.json'),
      JSON.stringify({
        name: '@kestack/kabuki',
        type: 'module',
        exports: { './pwa': './client.js' },
      }),
    );
    await writeFile(
      join(packageRoot, 'client.js'),
      "export { default } from 'virtual:kabuki/pwa/client';",
    );
    await writeFile(
      join(installedRoot, 'server.js'),
      "export { default } from '@kestack/kabuki/pwa';",
    );
    await build({
      configFile: false,
      root: installedRoot,
      logLevel: 'silent',
      plugins: [pwa({ name: 'Fixture', enabled: false })],
      build: {
        ssr: 'server.js',
        outDir: join(installedRoot, 'dist'),
        rolldownOptions: { output: { entryFileNames: 'server.mjs' } },
      },
    });
    const entry = pathToFileURL(join(installedRoot, 'dist/server.mjs')).href;
    const server = await import(/* @vite-ignore */ entry);
    expect(server.default).toMatchObject({ enabled: false, buildId: null });
  });

  it('says the build is no PWA under noPwa(), and writes no worker', async () => {
    const offRoot = join(temp, 'off');
    await mkdir(offRoot, { recursive: true });
    await writeFile(
      join(offRoot, 'server.js'),
      "export { default, included } from 'virtual:kabuki/pwa/client';",
    );
    const outDir = join(offRoot, 'dist');
    await build({
      configFile: false,
      root: offRoot,
      logLevel: 'silent',
      plugins: [noPwa()],
      build: {
        ssr: 'server.js',
        outDir,
        rolldownOptions: { output: { entryFileNames: 'server.mjs' } },
      },
    });
    const server = await import(
      /* @vite-ignore */ pathToFileURL(join(outDir, 'server.mjs')).href
    );
    expect(server).toMatchObject({ default: null, included: false });
    await expect(readFile(join(outDir, 'sw.js'))).rejects.toThrow();
  });

  it('writes the worker, manifest, headers and Precache', async () => {
    const out = await buildFixture('app', { ...app, worker: 'src/sw.js' });
    const info = (await out.runWorker())['__PWA_INFO__'] as WorkerBuildInfo;

    const urls = info.precache.map((entry) => entry.url).sort();
    const assets = urls.filter((url) => url.startsWith('/assets/'));
    expect(assets).toHaveLength(3);
    expect(assets).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^\/assets\/font-.*\.woff2$/),
        expect.stringMatching(/^\/assets\/index-.*\.css$/),
        expect.stringMatching(/^\/assets\/index-.*\.js$/),
      ]),
    );
    expect(urls.filter((url) => !url.startsWith('/assets/'))).toEqual([
      '/icon-192.png',
    ]);
    expect(info.buildId).toMatch(/^[0-9a-f]{16}$/);

    expect(JSON.parse(await out.read('manifest.webmanifest'))).toMatchObject({
      name: 'Fixture',
      start_url: '/',
      display: 'standalone',
    });

    const headers = await out.read('_headers');
    expect(headers).toContain('/assets/*\n  Cache-Control: public');
    expect(headers).toContain('/sw.js\n  Cache-Control: no-cache');
    expect(headers).toContain(
      '/manifest.webmanifest\n  Cache-Control: no-cache',
    );

    const main = await out.read(
      urls.find((url) => url.endsWith('.js'))?.slice(1) ?? '',
    );
    expect(main).toContain('manifestUrl:`/manifest.webmanifest`');
    expect(main).toContain('buildId:null');
  });

  it("puts the worker, its scope, the manifest and the Pages manifest under Vite's base", async () => {
    const out = await buildFixture(
      'base',
      { ...app, worker: 'src/sw.js' },
      false,
      { root, base: '/app/' },
    );
    const info = (await out.runWorker())['__PWA_INFO__'] as WorkerBuildInfo;
    const main = await out.read(
      info.precache
        .find((entry) => entry.url.endsWith('.js'))
        ?.url.slice('/app/'.length) ?? '',
    );
    expect(main).toContain('swUrl:`/app/sw.js`');
    expect(main).toContain('scope:`/app/`');
    expect(main).toContain('manifestUrl:`/app/manifest.webmanifest`');
    expect(JSON.parse(await out.read('manifest.webmanifest'))).toMatchObject({
      start_url: '/app/',
      scope: '/app/',
    });
  });

  it('gives the same Build ID to the same build', async () => {
    const a = await buildFixture('same-a', {
      name: 'Fixture',
      worker: 'src/sw.js',
    });
    const b = await buildFixture('same-b', {
      name: 'Fixture',
      worker: 'src/sw.js',
    });
    const id = async (out: typeof a) =>
      ((await out.runWorker())['__PWA_INFO__'] as WorkerBuildInfo).buildId;
    expect(await id(a)).toBe(await id(b));
  });

  it('tells the platform what it wrote, once the worker is beside the files', async () => {
    const told: Array<PwaWritten> = [];
    const out = await buildFixture(
      'written',
      { name: 'Fixture', worker: 'src/sw.js' },
      false,
      { root },
      {
        written: async (pwa) => {
          told.push(pwa);
          await readFile(join(pwa.outDir, 'sw.js'));
        },
      },
    );
    const info = (await out.runWorker())['__PWA_INFO__'] as WorkerBuildInfo;
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({
      buildId: info.buildId,
      outDir: join(temp, 'written'),
      base: '/',
      precache: info.precache,
    });
    expect(Number.isNaN(Date.parse(told[0]!.builtAt))).toBe(false);
  });

  it('hands the Build ID to the server environment', async () => {
    const out = await buildFixture(
      'ssr',
      { name: 'Fixture', worker: 'src/sw.js' },
      true,
    );
    const { buildId } = (await out.runWorker())[
      '__PWA_INFO__'
    ] as WorkerBuildInfo;
    const serverEntry = await readFile(
      join(temp, 'ssr-server', 'server.js'),
      'utf8',
    );
    expect(serverEntry).toContain(buildId);
  });

  it('bundles the built-in entry when the app has no src/sw.ts', async () => {
    const out = await buildFixture('default', { name: 'Fixture' });
    expect((await out.runWorker())['__PWA_DEFAULT_ENTRY__']).toBe(true);
  });

  it('imports each plugin into the built-in entry, read as the page reads its packages', async () => {
    const pluginRoot = join(temp, 'plugins');
    const pkg = join(pluginRoot, 'node_modules/fake-plugin');
    await mkdir(join(pluginRoot, 'src'), { recursive: true });
    await mkdir(pkg, { recursive: true });
    await writeFile(
      join(pluginRoot, 'index.html'),
      '<script type="module" src="/src/main.js"></script>',
    );
    await writeFile(join(pluginRoot, 'src/main.js'), '');
    await writeFile(
      join(pkg, 'package.json'),
      JSON.stringify({
        name: 'fake-plugin',
        type: 'module',
        exports: {
          '.': { '@kestack/source': './source.js', default: './dist.js' },
        },
      }),
    );
    const plugin = (from: string) =>
      `export default { name: 'fake', start: (global) => { global.__PLUGIN__ = '${from}'; } };`;
    await writeFile(join(pkg, 'source.js'), plugin('source'));
    await writeFile(join(pkg, 'dist.js'), plugin('dist'));

    const options = { name: 'Fixture', plugins: ['fake-plugin'] };
    const dev = await buildFixture('plugins-dev', options, false, {
      root: pluginRoot,
      conditions: ['@kestack/source', ...defaultClientConditions],
    });
    expect(await dev.runWorker()).toMatchObject({
      __PWA_DEFAULT_ENTRY__: true,
      __PLUGIN__: 'source',
    });
    const built = await buildFixture('plugins-build', options, false, {
      root: pluginRoot,
    });
    expect((await built.runWorker())['__PLUGIN__']).toBe('dist');
  });

  it('fails the build when an app with its own src/sw.ts sets plugins', async () => {
    const ownRoot = join(temp, 'own-entry');
    await mkdir(join(ownRoot, 'src'), { recursive: true });
    await writeFile(
      join(ownRoot, 'index.html'),
      '<script type="module" src="/src/main.js"></script>',
    );
    await writeFile(join(ownRoot, 'src/main.js'), '');
    await writeFile(join(ownRoot, 'src/sw.ts'), '');
    await expect(
      buildFixture('own-entry', { name: 'Fixture', plugins: ['x'] }, false, {
        root: ownRoot,
      }),
    ).rejects.toThrow(
      /`plugins` is for the built-in worker entry.*src\/sw\.ts/,
    );
  });

  it('ships the Kill Switch when disabled', async () => {
    const out = await buildFixture('kill', { ...app, enabled: false });
    const script = await out.read('sw.js');
    expect(script).toContain('web-platform Kill Switch');
    expect(script).toContain(
      '["web-platform:pwa:","pwa-toolkit:","kabuki-pages"]',
    );
    expect(await out.read('_headers')).toContain(
      '/sw.js\n  Cache-Control: no-cache',
    );
  });
});

describe('defaultEntrySource', () => {
  it('starts the worker with no plugins', () => {
    expect(defaultEntrySource([])).toBe(
      "import { runServiceWorker } from '@kestack/kabuki/pwa/worker';\nrunServiceWorker({ plugins: [] });\n",
    );
  });

  it("imports each specifier's default export, in order", () => {
    expect(defaultEntrySource(['@acme/download/worker', './sync.ts'])).toBe(
      [
        "import { runServiceWorker } from '@kestack/kabuki/pwa/worker';",
        'import plugin0 from "@acme/download/worker";',
        'import plugin1 from "./sync.ts";',
        'runServiceWorker({ plugins: [plugin0, plugin1] });',
        '',
      ].join('\n'),
    );
  });
});
