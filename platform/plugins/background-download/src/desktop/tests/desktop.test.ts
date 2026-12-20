import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Download } from '../../contract/index.ts';

vi.mock('electron', () => ({
  net: { fetch: (url: string, init?: RequestInit) => fetch(url, init) },
}));

const { default: plugin } = await import('../desktop.ts');

const bytes = (size: number) =>
  Buffer.from(Array.from({ length: size }, (_, at) => at % 251));

let server: Server;
let base: string;
const ranges: Array<string | undefined> = [];

beforeAll(async () => {
  server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://x');
    const size = Number(url.searchParams.get('size') ?? 0);
    if (url.pathname === '/missing') {
      response.writeHead(404).end();
      return;
    }
    const body = bytes(size);
    ranges.push(request.headers.range);
    const from = Number(
      /bytes=(\d+)-/.exec(request.headers.range ?? '')?.[1] ?? 0,
    );
    response.writeHead(from > 0 ? 206 : 200, {
      'content-type': 'application/octet-stream',
      'content-length': String(size - from),
      ...(from > 0
        ? { 'content-range': `bytes ${from}-${size - 1}/${size}` }
        : {}),
    });
    if (url.pathname === '/slow') {
      response.write(body.subarray(from, from + 1024));
      return;
    }
    response.end(body.subarray(from));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const make = (dataDir = mkdtempSync(join(tmpdir(), 'desktop-download-'))) => {
  const changes: Download[] = [];
  const methods = plugin.make({
    shell: {
      id: 'app.x',
      name: 'X',
      url: 'https://x.app',
      desktop: { build: 1, minBuild: 1 },
    },
    dataDir,
    emit: (_event, data) => changes.push(data as Download),
    onOpenUrl: () => () => undefined,
    onQuit: () => () => undefined,
    focus: () => undefined,
  });
  return { methods, changes, dataDir };
};

const until = async (check: () => boolean) => {
  for (let tries = 0; tries < 1000 && !check(); tries += 1)
    await new Promise((done) => setTimeout(done, 10));
  expect(check()).toBe(true);
};

const readAll = async (
  methods: ReturnType<typeof make>['methods'],
  id: string,
) => {
  const parts: Buffer[] = [];
  for (let offset = 0; ;) {
    const chunk = await methods.read({ id, offset, length: 4000 });
    const part = Buffer.from(chunk.data, 'base64');
    parts.push(part);
    offset += part.length;
    if (chunk.eof) return Buffer.concat(parts);
  }
};

const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');

describe('the desktop download', () => {
  it('downloads to disk, tells each change, and reads back the same bytes', async () => {
    const { methods, changes } = make();
    const started = await methods.start({
      id: 'a',
      url: `${base}/file?size=10000`,
      title: 'A',
    });
    expect(started.state).toBe('queued');
    await until(() => changes.at(-1)?.state === 'done');
    expect(changes.at(-1)).toMatchObject({ received: 10000, total: 10000 });
    await expect(methods.src({ id: 'a' })).resolves.toEqual({
      url: null,
      type: 'application/octet-stream',
    });
    expect(sha(await readAll(methods, 'a'))).toBe(sha(bytes(10000)));
    expect((await methods.list()).downloads.map((each) => each.id)).toEqual([
      'a',
    ]);
  });

  it('refuses an id that is taken, and an unknown one', async () => {
    const { methods, changes } = make();
    await methods.start({ id: 'a', url: `${base}/file?size=10`, title: 'A' });
    await expect(
      methods.start({ id: 'a', url: `${base}/file?size=10`, title: 'A' }),
    ).rejects.toMatchObject({ code: 'Exists' });
    await expect(methods.cancel({ id: 'nope' })).rejects.toMatchObject({
      code: 'NotFound',
    });
    await until(() => changes.at(-1)?.state === 'done');
  });

  it('fails a download the server refuses', async () => {
    const { methods, changes } = make();
    await methods.start({ id: 'm', url: `${base}/missing`, title: 'M' });
    await until(() => changes.at(-1)?.state === 'failed');
    expect(changes.at(-1)?.error).toMatch(/404/);
  });

  it('cancels a running download, and forgets a removed one', async () => {
    const { methods, changes } = make();
    await methods.start({
      id: 's',
      url: `${base}/slow?size=100000`,
      title: 'S',
    });
    await until(() => (changes.at(-1)?.received ?? 0) > 0);
    await methods.cancel({ id: 's' });
    expect((await methods.get({ id: 's' })).download?.state).toBe('cancelled');
    await methods.remove({ id: 's' });
    expect((await methods.get({ id: 's' })).download).toBeNull();
    await methods.remove({ id: 's' });
  });

  it('carries on after a restart, from where it stopped', async () => {
    const first = make();
    await first.methods.start({
      id: 'r',
      url: `${base}/slow?size=50000`,
      title: 'R',
    });
    await until(() => (first.changes.at(-1)?.received ?? 0) >= 1024);
    const file = join(first.dataDir, 'files', 'r');
    await until(() => existsSync(file) && statSync(file).size >= 1024);
    const again = make(first.dataDir);
    await until(() => ranges.includes('bytes=1024-'));
    expect((await again.methods.get({ id: 'r' })).download?.state).toBe(
      'running',
    );
    await again.methods.cancel({ id: 'r' });
    await first.methods.cancel({ id: 'r' }).catch(() => undefined);
  });

  it('pauses while keeping partial bytes on disk, then resumes with Range', async () => {
    const { methods, changes, dataDir } = make();
    await methods.start({
      id: 'p',
      url: `${base}/slow?size=2048`,
      title: 'P',
    });
    await until(() => (changes.at(-1)?.received ?? 0) >= 1024);
    const file = join(dataDir, 'files', 'p');
    await until(() => existsSync(file) && statSync(file).size >= 1024);
    await methods.pause({ id: 'p' });
    expect((await methods.get({ id: 'p' })).download?.state).toBe('paused');
    expect(statSync(file).size).toBeGreaterThanOrEqual(1024);
    await methods.resume({ id: 'p' });
    await until(() => ranges.includes('bytes=1024-'));
    await methods.cancel({ id: 'p' });
  });
});
