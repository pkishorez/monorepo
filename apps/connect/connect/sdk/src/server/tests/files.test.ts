import {
  mkdirSync,
  mkdtempSync,
  openSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
  closeSync,
} from 'node:fs';
import { request } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/memory';
import {
  disk,
  freePort,
  greetHandlers,
  Greetings,
  listenOn,
  notesTable,
} from '../../tests/fixture.ts';
import { fileUrl } from '../../app-contract/index.ts';
import { defineAppServer } from '../index.ts';
import { serveApp } from '../run.ts';

const KEY = 'the key/1';
const FILM = '0123456789';
const LONG = `${'फ़िल्म '.repeat(12)}.mp4`;
const HUGE = 6 * 1024 ** 3;

const app = defineAppServer({
  contract: Greetings,
  table: notesTable,
  handlers: greetHandlers,
  files: (path) => {
    if (path === 'none') return Effect.succeed(null);
    if (path === 'outside') return Effect.succeed('../secret.txt');
    if (path === 'absolute') return Effect.succeed('/etc/hosts');
    return Effect.succeed(join('videos', path));
  },
});

const served = Effect.gen(function* () {
  const computer = mkdtempSync(join(tmpdir(), 'connect-files-'));
  const dataFolder = join(computer, 'data');
  mkdirSync(join(dataFolder, 'videos/one two'), { recursive: true });
  writeFileSync(join(computer, 'secret.txt'), 'secret');
  writeFileSync(join(dataFolder, 'videos/one two/film #1?.mp4'), FILM);
  writeFileSync(join(dataFolder, 'videos', LONG), FILM);
  symlinkSync(
    join(computer, 'secret.txt'),
    join(dataFolder, 'videos/link.txt'),
  );
  closeSync(openSync(join(dataFolder, 'videos/huge.mp4'), 'w'));
  truncateSync(join(dataFolder, 'videos/huge.mp4'), HUGE);
  const port = yield* freePort;
  yield* serveApp(
    app,
    {
      listen: listenOn,
      disk,
      bindTable: (table) => ({
        layer: Memory.layer(table),
        setup: Effect.void,
      }),
    },
    { port, key: KEY, dataFolder },
  );
  return { url: `http://127.0.0.1:${port}`, key: KEY };
});

type Server = Effect.Success<typeof served>;

const run = <A, E>(
  test: (server: Server) => Effect.Effect<A, E, Scope.Scope>,
) =>
  Effect.runPromise(
    Effect.scoped(Effect.flatMap(served, test)).pipe(
      Effect.timeout('10 seconds'),
    ),
  );

const FILE = 'one two/film #1?.mp4';

const ask = (url: string, init?: RequestInit) =>
  Effect.promise(async () => {
    const answer = await fetch(url, init);
    return {
      status: answer.status,
      headers: answer.headers,
      text: await answer.text(),
    };
  });

const range = (server: Server, bytes: string) =>
  ask(fileUrl(server, FILE), { headers: { range: `bytes=${bytes}` } });

const askAsWritten = ({ url }: Server, path: string) =>
  Effect.promise(
    () =>
      new Promise<number | undefined>((resolve, reject) => {
        const { hostname, port } = new URL(url);
        request({ hostname, port, path }, (answer) => {
          answer.resume();
          resolve(answer.statusCode);
        })
          .on('error', reject)
          .end();
      }),
  );

describe('files', () => {
  it('serves a whole file, with its size, its type and an ETag', () =>
    run((server) =>
      Effect.gen(function* () {
        const film = yield* ask(fileUrl(server, FILE));
        expect([film.status, film.text]).toEqual([200, FILM]);
        expect(film.headers.get('content-length')).toBe('10');
        expect(film.headers.get('content-type')).toBe('video/mp4');
        expect(film.headers.get('accept-ranges')).toBe('bytes');
        const etag = film.headers.get('etag') ?? '';
        expect(etag).not.toBe('');
        const again = yield* ask(fileUrl(server, FILE), {
          headers: { 'if-none-match': etag },
        });
        expect([again.status, again.text]).toEqual([304, '']);
      }),
    ));

  it('serves a file with a long name in any script', () =>
    run((server) =>
      Effect.gen(function* () {
        expect((yield* ask(fileUrl(server, LONG))).text).toBe(FILM);
      }),
    ));

  it('serves the first bytes, the middle, the rest and the last', () =>
    run((server) =>
      Effect.gen(function* () {
        const asked = [
          ['0-0', '0', '0-0'],
          ['3-5', '345', '3-5'],
          ['7-', '789', '7-9'],
          ['8-100', '89', '8-9'],
          ['-2', '89', '8-9'],
        ] as const;
        for (const [bytes, text, given] of asked) {
          const part = yield* range(server, bytes);
          expect([part.status, part.text]).toEqual([206, text]);
          expect(part.headers.get('content-range')).toBe(`bytes ${given}/10`);
          expect(part.headers.get('content-length')).toBe(`${text.length}`);
        }
      }),
    ));

  it('refuses a range past the end, saying how long the file is', () =>
    run((server) =>
      Effect.gen(function* () {
        const past = yield* range(server, '10-');
        expect([past.status, past.headers.get('content-range')]).toEqual([
          416,
          'bytes */10',
        ]);
      }),
    ));

  it('answers HEAD with the headers alone', () =>
    run((server) =>
      Effect.gen(function* () {
        const head = yield* ask(fileUrl(server, FILE), { method: 'HEAD' });
        expect([head.status, head.text]).toEqual([200, '']);
        expect(head.headers.get('content-length')).toBe('10');
      }),
    ));

  it('refuses a caller without the key', () =>
    run((server) =>
      Effect.gen(function* () {
        const { url } = server;
        const wrong = yield* ask(fileUrl({ url, key: 'wrong' }, FILE));
        expect([wrong.status, wrong.text]).toEqual([401, '']);
        expect((yield* ask(`${url}/files/film.mp4`)).status).toBe(401);
      }),
    ));

  it('has no file that is missing, a folder, or that the App does not give', () =>
    run((server) =>
      Effect.gen(function* () {
        for (const path of ['missing.mp4', 'one two', 'none'])
          expect((yield* ask(fileUrl(server, path))).status).toBe(404);
      }),
    ));

  it('never leaves the data folder, however the path is written', () =>
    run((server) =>
      Effect.gen(function* () {
        const key = `?key=${encodeURIComponent(KEY)}`;
        for (const path of [
          '/files/../../secret.txt',
          '/files/../secret.txt',
          '/files/%2e%2e/%2e%2e/secret.txt',
          '/files/..%2f..%2fsecret.txt',
          '/files/%2e%2e%2f%2e%2e%2fsecret.txt',
          '/files/..%5c..%5csecret.txt',
          '/files/%252e%252e%252f%252e%252e%252fsecret.txt',
          '/files//etc/hosts',
          '/files/%2fetc%2fhosts',
          '/files/%00',
          '/files/%E0%A4%A',
          '/files/',
          '/files/outside',
          '/files/absolute',
          '/files/link.txt',
        ])
          expect([path, yield* askAsWritten(server, path + key)]).toEqual([
            path,
            404,
          ]);
      }),
    ));

  it('answers a page of any origin, and its preflight', () =>
    run((server) =>
      Effect.gen(function* () {
        const film = yield* ask(fileUrl(server, FILE));
        expect(film.headers.get('access-control-allow-origin')).toBe('*');
        expect(film.headers.get('access-control-expose-headers')).toContain(
          'Content-Range',
        );
        const preflight = yield* ask(fileUrl(server, FILE), {
          method: 'OPTIONS',
        });
        expect(preflight.status).toBe(204);
        expect(preflight.headers.get('access-control-allow-headers')).toContain(
          'Range',
        );
        const posted = yield* ask(fileUrl(server, FILE), { method: 'POST' });
        expect(posted.status).toBe(405);
      }),
    ));

  it('streams a file larger than memory, and reads no more than is taken', () =>
    run((server) =>
      Effect.gen(function* () {
        const before = process.memoryUsage().rss;
        const answer = yield* Effect.promise(
          () =>
            new Promise<IncomingMessage>((resolve, reject) => {
              request(fileUrl(server, 'huge.mp4'), resolve)
                .on('error', reject)
                .end();
            }),
        );
        expect(answer.headers['content-length']).toBe(`${HUGE}`);
        yield* Effect.promise(
          () =>
            new Promise((resolve) => {
              answer.once('readable', () => resolve(answer.read()));
            }),
        );
        yield* Effect.sleep('200 millis');
        expect(process.memoryUsage().rss - before).toBeLessThan(
          200 * 1024 ** 2,
        );
        answer.destroy();
        const last = yield* ask(fileUrl(server, 'huge.mp4'), {
          headers: { range: `bytes=${HUGE - 3}-` },
        });
        expect([last.status, last.text.length]).toEqual([206, 3]);
      }),
    ));
});
