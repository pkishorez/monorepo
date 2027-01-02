import {
  closeSync,
  mkdtempSync,
  openSync,
  realpathSync,
  symlinkSync,
  truncateSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { assistantData } from '../services/assistant-data/fake/index.ts';
import { disk } from '../services/disk/fake/index.ts';
import { nodeDiskLayer } from '../services/disk/real/index.ts';
import { folders } from '../services/folders/fake/index.ts';
import { ShownFiles } from '../services/shown-files/contract/index.ts';
import { signedShownFilesLayer } from '../services/shown-files/real/index.ts';
import { uploadFiles } from '../services/upload-files/fake/index.ts';
import { filesForConnectUi } from '../http/for-connect-ui/index.ts';

const HUGE = 3 * 1024 ** 3;

const folder = realpathSync(mkdtempSync(join(tmpdir(), 'shown-')));

writeFileSync(join(folder, 'film.mp4'), '0123456789');
writeFileSync(join(folder, 'empty.txt'), '');
writeFileSync(join(folder, 'page.html'), '<script>alert(1)</script>');
writeFileSync(join(folder, 'drawing.svg'), '<svg onload="alert(1)"/>');
writeFileSync(join(folder, 'notes.md'), '# फ़िल्म');
writeFileSync(join(folder, `it's "फ़िल्म"; a=b.txt`), 'a');
closeSync(openSync(join(folder, 'huge.mp4'), 'w'));
truncateSync(join(folder, 'huge.mp4'), HUGE);

const shown = signedShownFilesLayer.pipe(
  Layer.provide(nodeDiskLayer),
  Layer.provide(
    FakeWorld.make([folders, disk, assistantData, uploadFiles]).layer,
  ),
);

const serving = (
  use: (
    ask: (name: string, init?: RequestInit) => Promise<Response>,
  ) => Promise<unknown>,
) =>
  Effect.gen(function* () {
    const { links } = yield* ShownFiles;
    const server = yield* HttpServer.HttpServer;
    const local = HttpServer.formatAddress(server.address);
    yield* Layer.build(
      HttpRouter.serve(filesForConnectUi, { disableListenLog: true }),
    );
    yield* Effect.promise(() =>
      use(async (name, init = {}) => {
        const [link] = await Effect.runPromise(
          links('todos', [join(folder, name)]),
        );
        return fetch(`${local}${link?.address ?? '/files/none'}`, init);
      }),
    );
  }).pipe(
    Effect.scoped,
    Effect.provide(shown),
    Effect.provide(
      NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
    ),
    Effect.runPromise,
  );

describe('a file shown in a chat', () => {
  it('is given whole, safely, to another origin', () =>
    serving(async (ask) => {
      const answer = await ask('film.mp4');
      expect(answer.status).toBe(200);
      expect(Object.fromEntries(answer.headers)).toMatchObject({
        'accept-ranges': 'bytes',
        'access-control-allow-origin': '*',
        'cache-control': 'private, no-cache',
        'content-disposition': "inline; filename*=UTF-8''film.mp4",
        'content-length': '10',
        'content-security-policy':
          "sandbox; default-src 'none'; media-src 'self'",
        'content-type': 'video/mp4',
        'cross-origin-resource-policy': 'cross-origin',
        'referrer-policy': 'no-referrer',
        'x-content-type-options': 'nosniff',
      });
      expect(await answer.text()).toBe('0123456789');
    }));

  it.each([
    ['bytes=0-1', 206, '01', 'bytes 0-1/10'],
    ['bytes=4-', 206, '456789', 'bytes 4-9/10'],
    ['bytes=-3', 206, '789', 'bytes 7-9/10'],
    ['bytes=-99', 206, '0123456789', 'bytes 0-9/10'],
    ['bytes=8-99', 206, '89', 'bytes 8-9/10'],
    ['bytes=9-9', 206, '9', 'bytes 9-9/10'],
    ['bytes=10-', 416, '', 'bytes */10'],
    ['bytes=-0', 416, '', 'bytes */10'],
    ['bytes=5-2', 200, '0123456789', null],
    ['bytes=0-1,4-5', 200, '0123456789', null],
    ['bytes=-', 200, '0123456789', null],
    ['lines=0-1', 200, '0123456789', null],
  ])('answers %s with %s', (range, status, body, said) =>
    serving(async (ask) => {
      const answer = await ask('film.mp4', { headers: { range } });
      expect(answer.status).toBe(status);
      expect(answer.headers.get('content-range')).toBe(said);
      expect(await answer.text()).toBe(body);
    }),
  );

  it('gives a range only of the file that was asked about before', () =>
    serving(async (ask) => {
      const etag = (await ask('film.mp4')).headers.get('etag') ?? '';
      const given = async (ifRange: string) =>
        (
          await ask('film.mp4', {
            headers: { range: 'bytes=0-1', 'if-range': ifRange },
          })
        ).text();
      expect(await given(etag)).toBe('01');
      expect(await given('"other"')).toBe('0123456789');
      const again = await ask('film.mp4', {
        headers: { 'if-none-match': etag },
        cache: 'no-store',
      });
      expect(again.status).toBe(304);
    }));

  it('says how large it is without its bytes, also an empty one', () =>
    serving(async (ask) => {
      const huge = await ask('huge.mp4', { method: 'HEAD' });
      expect(huge.status).toBe(200);
      expect(huge.headers.get('content-length')).toBe(`${HUGE}`);
      const end = await ask('huge.mp4', {
        headers: { range: `bytes=${HUGE - 2}-` },
      });
      expect((await end.arrayBuffer()).byteLength).toBe(2);
      const empty = await ask('empty.txt');
      expect([empty.status, await empty.text()]).toEqual([200, '']);
    }));

  it('streams a huge one, and stops reading when nobody listens', () =>
    serving(async (ask) => {
      const before = process.memoryUsage().rss;
      const answer = await ask('huge.mp4');
      const reader = answer.body!.getReader();
      let read = 0;
      while (read < 200 * 1024 ** 2)
        read += (await reader.read()).value?.length ?? 0;
      await reader.cancel();
      expect(process.memoryUsage().rss - before).toBeLessThan(400 * 1024 ** 2);
    }));

  it.each([
    ['page.html', 'application/octet-stream', 'attachment'],
    ['drawing.svg', 'application/octet-stream', 'attachment'],
    ['notes.md', 'text/plain; charset=utf-8', 'inline'],
  ])('gives %s as %s', (name, type, disposition) =>
    serving(async (ask) => {
      const { headers } = await ask(name);
      expect(headers.get('content-type')).toBe(type);
      expect(headers.get('content-disposition')).toMatch(
        new RegExp(`^${disposition};`),
      );
    }),
  );

  it('says its name in a way no header breaks on', () =>
    serving(async (ask) => {
      const { headers } = await ask(`it's "फ़िल्म"; a=b.txt`);
      expect(headers.get('content-disposition')).toMatch(
        /^inline; filename\*=UTF-8''it%27s%20%22[%0-9A-F]+%22%3B%20a%3Db\.txt$/,
      );
    }));

  it('is not there when its address is wrong, or a link took its place', () =>
    serving(async (ask) => {
      expect((await ask('gone')).status).toBe(404);
      writeFileSync(join(folder, 'swapped.txt'), 'a');
      const { url: address } = await ask('swapped.txt');
      unlinkSync(join(folder, 'swapped.txt'));
      symlinkSync('/etc/hosts', join(folder, 'swapped.txt'));
      const swapped = await fetch(address);
      expect([swapped.status, await swapped.text()]).toEqual([404, '']);
      expect((await fetch(address.slice(0, -5))).status).toBe(404);
    }));
});
