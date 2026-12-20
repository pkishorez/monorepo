import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PwaWritten } from '@kestack/kabuki/start/types';
import { Schema } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { AppManifest } from '../../../manifest/manifest.ts';
import { manifestOf, writeManifest } from '../manifest.ts';

const temp = await mkdtemp(join(tmpdir(), 'web-platform-manifest-'));
afterAll(() => rm(temp, { recursive: true, force: true }));

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const config = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
};

const built = async (name: string, base = '/'): Promise<PwaWritten> => {
  const root = join(temp, name);
  const outDir = join(root, 'dist/client');
  await mkdir(join(outDir, 'assets'), { recursive: true });
  await writeFile(join(outDir, '_shell.html'), '<html></html>');
  await writeFile(join(outDir, 'assets/app.js'), 'run()');
  return {
    buildId: 'b1' as PwaWritten['buildId'],
    builtAt: '2026-12-20T10:00:00.000Z',
    root,
    outDir,
    base,
    precache: [
      { url: `${base}_shell.html`, revision: 'r1', bytes: 13 },
      { url: `${base}assets/app.js`, revision: 'r2', bytes: 5 },
    ],
  };
};

describe('manifestOf', () => {
  it('lists every precached file with its sha256 and size', async () => {
    const manifest = await manifestOf(config, await built('files'));
    expect(manifest).toEqual({
      app: 'app.example.notes',
      version: 'b1',
      builtAt: '2026-12-20T10:00:00.000Z',
      files: [
        { path: '/_shell.html', sha256: sha256('<html></html>'), bytes: 13 },
        { path: '/assets/app.js', sha256: sha256('run()'), bytes: 5 },
      ],
      entry: '/_shell.html',
      plugins: {},
    });
  });

  it('reads files under a base from the output folder', async () => {
    const manifest = await manifestOf(config, await built('base', '/docs/'));
    expect(manifest.files.map((file) => file.path)).toEqual([
      '/docs/_shell.html',
      '/docs/assets/app.js',
    ]);
  });

  it('names each native plugin the app depends on, with its version', async () => {
    const pwa = await built('plugins');
    const plugin = (name: string, manifest: object) =>
      writeFile(
        join(pwa.root, 'node_modules', name, 'package.json'),
        JSON.stringify({ name, ...manifest }),
      );
    await mkdir(join(pwa.root, 'node_modules/@x/native'), { recursive: true });
    await mkdir(join(pwa.root, 'node_modules/@x/desktop'), { recursive: true });
    await mkdir(join(pwa.root, 'node_modules/@x/worker'), { recursive: true });
    await plugin('@x/native', {
      version: '1.2.0',
      capacitor: { ios: { src: 'ios' } },
    });
    await plugin('@x/desktop', {
      version: '2.0.1',
      kestack: { plugin: { desktop: './desktop' } },
    });
    await plugin('@x/worker', {
      version: '1.0.0',
      kestack: { plugin: { worker: './worker' } },
    });
    await writeFile(
      join(pwa.root, 'package.json'),
      JSON.stringify({
        dependencies: { '@x/native': '*', '@x/desktop': '*', '@x/worker': '*' },
      }),
    );
    const manifest = await manifestOf(config, pwa);
    expect(manifest.plugins).toEqual({
      '@x/native': '1.2.0',
      '@x/desktop': '2.0.1',
    });
  });
});

describe('writeManifest', () => {
  it('writes /__manifest.json for an app with an app.config.ts', async () => {
    const pwa = await built('written');
    await writeFile(
      join(pwa.root, 'app.config.ts'),
      `export default ${JSON.stringify(config)};\n`,
    );
    await writeManifest(pwa);
    const text = await readFile(join(pwa.outDir, '__manifest.json'), 'utf8');
    const manifest = Schema.decodeUnknownSync(AppManifest)(JSON.parse(text));
    expect(manifest.app).toBe('app.example.notes');
    expect(manifest.files).toHaveLength(2);
  });

  it('writes nothing for an app without one', async () => {
    const pwa = await built('none');
    await writeManifest(pwa);
    await expect(
      readFile(join(pwa.outDir, '__manifest.json')),
    ).rejects.toThrow();
  });
});
