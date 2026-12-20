import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import type { NativeStatus } from '../../contract/index.ts';
import plugin from '../desktop.ts';
import { pluginsFit } from '../fit.ts';

const temp = mkdtempSync(join(tmpdir(), 'web-update-desktop-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
afterEach(() => vi.unstubAllGlobals());

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

const manifestOf = (version: string, plugins: Record<string, string> = {}) => ({
  app: 'app.example.notes',
  version,
  builtAt: '2026-12-20T10:00:00.000Z',
  files: [
    {
      path: '/_shell.html',
      sha256: sha(`shell ${version}`),
      bytes: `shell ${version}`.length,
    },
  ],
  entry: '/_shell.html',
  plugins,
});

const site = (version: string, plugins?: Record<string, string>) => {
  const files: Record<string, string> = {
    '/__manifest.json': JSON.stringify(manifestOf(version, plugins)),
    '/_shell.html': `shell ${version}`,
  };
  vi.stubGlobal('fetch', (url: URL) => {
    const body = files[url.pathname];
    return Promise.resolve(
      body === undefined
        ? new Response(null, { status: 404 })
        : new Response(body),
    );
  });
};

const app = (name: string) => {
  const builtIn = join(temp, name, 'web');
  mkdirSync(builtIn, { recursive: true });
  writeFileSync(
    join(builtIn, '__manifest.json'),
    JSON.stringify(manifestOf('b1')),
  );
  const dataDir = join(temp, name, 'data');
  mkdirSync(dataDir, { recursive: true });
  const served: string[] = [];
  const said: NativeStatus[] = [];
  const start = () =>
    plugin.make({
      shell: {
        id: 'app.example.notes',
        name: 'Notes',
        url: 'https://notes.example.app',
        desktop: { build: 1 },
      },
      carried: { '@x/native': '1.0.0' },
      website: {
        url: 'https://notes.example.app',
        builtIn,
        serve: (folder) => served.push(folder),
      },
      dataDir,
      emit: (_event, data) => said.push(data as NativeStatus),
      onOpenUrl: () => () => undefined,
      onQuit: () => () => undefined,
      focus: () => undefined,
    });
  return { start, served, said, dataDir };
};

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('WebUpdate on the desktop', () => {
  it('is Latest when the site serves the version the app carries', async () => {
    site('b1');
    const { start } = app('latest');
    const made = start();
    await settled();
    expect(await made.check()).toEqual({ state: 'Latest' });
    expect((await made.current()).id).toBe('b1');
  });

  it('downloads a newer version at launch, and switches to it', async () => {
    site('b2');
    const { start, served, said, dataDir } = app('newer');
    const made = start();
    await settled();
    expect(said.at(-1)).toEqual({ state: 'Downloaded', version: 'b2' });
    expect(readFileSync(join(dataDir, 'b2/index.html'), 'utf8')).toBe(
      'shell b2',
    );
    await made.switchToNew();
    expect(served).toEqual([join(dataDir, 'b2')]);
    expect((await made.current()).id).toBe('b2');
  });

  it('serves the downloaded version at the next launch, and keeps only it', async () => {
    site('b2');
    const { start, served, dataDir } = app('next');
    start();
    await settled();
    mkdirSync(join(dataDir, 'old'));
    start();
    await settled();
    expect(served).toEqual([join(dataDir, 'b2')]);
    expect(existsSync(join(dataDir, 'old'))).toBe(false);
  });

  it('refuses a version that needs newer plugins than the app has', async () => {
    site('b3', { '@x/native': '1.4.0' });
    const { start, dataDir } = app('unfit');
    const made = start();
    await settled();
    expect(await made.check()).toEqual({
      state: 'NeedsNewerApp',
      version: 'b3',
    });
    expect(existsSync(join(dataDir, 'b3'))).toBe(false);
  });
});

describe('pluginsFit', () => {
  it('fits on the same major with the app’s minor at least the website’s', () => {
    expect(pluginsFit({ a: '1.2.0' }, { a: '1.2.9' })).toBe(true);
    expect(pluginsFit({ a: '1.3.0' }, { a: '1.2.0' })).toBe(true);
    expect(pluginsFit({ a: '1.2.0' }, { a: '1.3.0' })).toBe(false);
    expect(pluginsFit({ a: '2.0.0' }, { a: '1.0.0' })).toBe(false);
  });

  it('leaves out a plugin the app does not carry', () => {
    expect(pluginsFit({}, { a: '1.0.0' })).toBe(true);
  });
});
