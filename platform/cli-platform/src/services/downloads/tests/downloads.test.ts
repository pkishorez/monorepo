import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { emptyPlace } from '../../../tests/fixtures/place.ts';
import { sha256, site } from '../../../tests/fixtures/site.ts';
import { folderLayer } from '../../folder/real/index.ts';
import { Downloads } from '../contract/index.ts';
import type { DownloadsShape } from '../contract/index.ts';
import { downloadsLayer } from '../real/index.ts';

const SERVER = 'console.log("Connect")\n';
const RUNS = '#!/bin/sh\necho runs\n';

const using = <A, E>(
  root: string,
  use: (downloads: DownloadsShape) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Downloads, use).pipe(
      Effect.provide(
        Layer.mergeAll(
          downloadsLayer.pipe(Layer.provide(folderLayer(root))),
          TestClock.layer(),
        ),
      ),
    ),
  );

const archive = () => {
  const place = emptyPlace();
  mkdirSync(join(place, 'in/docs'), { recursive: true });
  writeFileSync(join(place, 'in/cloudflared'), RUNS);
  chmodSync(join(place, 'in/cloudflared'), 0o755);
  writeFileSync(join(place, 'in/docs/read me.txt'), 'hello');
  execFileSync('tar', [
    '-czf',
    join(place, 'out.tgz'),
    '-C',
    join(place, 'in'),
    '.',
  ]);
  return readFileSync(join(place, 'out.tgz'));
};

describe('get', () => {
  it('gives the file exactly as downloaded, in a folder a person can read', async () => {
    const root = emptyPlace();
    const { url } = await site({ '/1.4/server.js?x=1': SERVER });
    const path = await using(root, (downloads) =>
      downloads.get({
        name: 'connect-server',
        url: url('/1.4/server.js?x=1'),
        sha256: sha256(SERVER),
      }),
    );
    expect(path).toBe(
      join(
        root,
        'downloads',
        `connect-server-${sha256(SERVER).slice(0, 12)}`,
        'server.js',
      ),
    );
    expect(readFileSync(path, 'utf8')).toBe(SERVER);
    expect(readdirSync(dirname(path)).toSorted()).toEqual([
      'info.json',
      'server.js',
    ]);
    expect(readdirSync(join(root, 'downloads'))).toHaveLength(1);
  });

  it('never downloads the same SHA-256 twice, whatever its name or address', async () => {
    const { url, asked } = await site({ '/a.js': SERVER, '/b.js': SERVER });
    const [first, second] = await using(emptyPlace(), (downloads) =>
      Effect.all([
        downloads.get({
          name: 'one',
          url: url('/a.js'),
          sha256: sha256(SERVER),
        }),
        downloads.get({
          name: 'two',
          url: url('/b.js'),
          sha256: sha256(SERVER),
        }),
      ]),
    );
    expect(second).toBe(first);
    expect(asked).toEqual(['/a.js']);
  });

  it('gives a program ready to run', async () => {
    const { url } = await site({ '/tool': RUNS });
    const path = await using(emptyPlace(), (downloads) =>
      downloads.get({ name: 'tool', url: url('/tool'), sha256: sha256(RUNS) }),
    );
    expect(execFileSync(path, { encoding: 'utf8' })).toBe('runs\n');
  });

  it('gives an archive as it is, not unpacked', async () => {
    const content = archive();
    const { url } = await site({ '/a.tgz': content });
    const path = await using(emptyPlace(), (downloads) =>
      downloads.get({ name: 'a', url: url('/a.tgz'), sha256: sha256(content) }),
    );
    expect(readFileSync(path).equals(content)).toBe(true);
    expect(existsSync(join(dirname(path), 'unpacked'))).toBe(false);
  });

  it('downloads again what somebody deleted', async () => {
    const root = emptyPlace();
    const { url, asked } = await site({ '/a.js': SERVER });
    const wanted = { name: 'a', url: url('/a.js'), sha256: sha256(SERVER) };
    const path = await using(root, (downloads) => downloads.get(wanted));
    rmSync(path);
    expect(await using(root, (downloads) => downloads.get(wanted))).toBe(path);
    expect(readFileSync(path, 'utf8')).toBe(SERVER);
    expect(asked).toHaveLength(2);
  });

  it('keeps one when two ask at the same time', async () => {
    const root = emptyPlace();
    const { url } = await site({ '/a.js': SERVER });
    const wanted = { name: 'a', url: url('/a.js'), sha256: sha256(SERVER) };
    const paths = await using(root, (downloads) =>
      Effect.all(
        Array.from({ length: 5 }, () => downloads.get(wanted)),
        { concurrency: 'unbounded' },
      ),
    );
    expect(new Set(paths).size).toBe(1);
    expect(readdirSync(join(root, 'downloads'))).toHaveLength(1);
  });

  it.each([
    ['another file', '/a.js', 'wrong-sha256'],
    ['a missing file', '/none', 'not-downloaded'],
    ['half a file', '/cut-short', 'not-downloaded'],
  ])('keeps nothing of %s', async (_, path, reason) => {
    const root = emptyPlace();
    const { url } = await site({ '/a.js': 'something else' });
    const error = await using(root, (downloads) =>
      Effect.flip(
        downloads.get({ name: 'a', url: url(path), sha256: sha256(SERVER) }),
      ),
    );
    expect(error.reason).toBe(reason);
    expect(readdirSync(join(root, 'downloads'))).toEqual([]);
  });

  it('says why when there is no internet', async () => {
    const error = await using(emptyPlace(), (downloads) =>
      Effect.flip(
        downloads.get({
          name: 'a',
          url: 'http://127.0.0.1:1/a.js',
          sha256: sha256(SERVER),
        }),
      ),
    );
    expect(error.reason).toBe('not-downloaded');
    expect(error.message).toMatch(/^Could not download a from http/);
  });

  it.each([
    { name: '../a' },
    { name: 'A b' },
    { url: 'nowhere' },
    { sha256: 'abc' },
  ])('refuses %o', async (wrong) => {
    const right = { name: 'a', url: 'http://a.test/', sha256: sha256('') };
    const error = await using(emptyPlace(), (downloads) =>
      Effect.flip(downloads.get({ ...right, ...wrong })),
    );
    expect(error.reason).toBe('not-asked-right');
  });

  it.each(['/info.json', '/unpacked', '/', '/.hidden'])(
    'keeps a file at %s apart from its own',
    async (at) => {
      const { url } = await site({ [at]: SERVER });
      const path = await using(emptyPlace(), (downloads) =>
        downloads.get({ name: 'a', url: url(at), sha256: sha256(SERVER) }),
      );
      expect(path.endsWith('/file-a')).toBe(true);
      expect(readFileSync(path, 'utf8')).toBe(SERVER);
    },
  );
});

describe('getAt', () => {
  const wanted = (url: string, sha256Of = SERVER) => ({
    name: 'todos',
    url,
    sha256: sha256(sha256Of),
  });

  it('puts the file at the name given, and nothing beside it', async () => {
    const root = emptyPlace();
    const { url } = await site({ '/server.mjs': SERVER });
    const path = await using(root, (downloads) =>
      downloads.getAt(
        wanted(url('/server.mjs')),
        'apps/todos/1.0.0/server.mjs',
      ),
    );
    expect(path).toBe(join(root, 'apps/todos/1.0.0/server.mjs'));
    expect(readFileSync(path, 'utf8')).toBe(SERVER);
    expect(readdirSync(dirname(path))).toEqual(['server.mjs']);
  });

  it('leaves nothing there when the file is not the one expected', async () => {
    const root = emptyPlace();
    const { url } = await site({ '/server.mjs': SERVER });
    const failed = await using(root, (downloads) =>
      Effect.flip(
        downloads.getAt(
          wanted(url('/server.mjs'), 'another file'),
          'apps/todos/1.0.0/server.mjs',
        ),
      ),
    );
    expect(failed.reason).toBe('wrong-sha256');
    expect(readdirSync(join(root, 'apps/todos/1.0.0'))).toEqual([]);
  });

  it('keeps a file already there with the SHA-256 expected', async () => {
    const root = emptyPlace();
    mkdirSync(join(root, 'apps/todos/1.0.0'), { recursive: true });
    writeFileSync(join(root, 'apps/todos/1.0.0/server.mjs'), SERVER);
    const path = await using(root, (downloads) =>
      downloads.getAt(
        wanted('http://127.0.0.1:9/server.mjs'),
        'apps/todos/1.0.0/server.mjs',
      ),
    );
    expect(readFileSync(path, 'utf8')).toBe(SERVER);
  });

  it("refuses a name outside the app's folder", async () => {
    const failed = await using(emptyPlace(), (downloads) =>
      Effect.flip(
        downloads.getAt(
          wanted('http://127.0.0.1:9/server.mjs'),
          '../server.mjs',
        ),
      ),
    );
    expect(failed.reason).toBe('disk');
  });
});

describe('getUnpacked', () => {
  it('gives the folder of what it held, unpacked once', async () => {
    const content = archive();
    const { url, asked } = await site({ '/a.tgz': content });
    const wanted = { name: 'a', url: url('/a.tgz'), sha256: sha256(content) };
    const [first, second] = await using(emptyPlace(), (downloads) =>
      Effect.all([
        downloads.getUnpacked(wanted),
        downloads.getUnpacked(wanted),
      ]),
    );
    expect(second).toBe(first);
    expect(asked).toHaveLength(1);
    expect(execFileSync(join(first, 'cloudflared'), { encoding: 'utf8' })).toBe(
      'runs\n',
    );
    expect(readFileSync(join(first, 'docs/read me.txt'), 'utf8')).toBe('hello');
    expect(readdirSync(dirname(first)).toSorted()).toEqual([
      'a.tgz',
      'info.json',
      'unpacked',
    ]);
  });

  it('unpacks one when several ask at the same time', async () => {
    const root = emptyPlace();
    const content = archive();
    const { url } = await site({ '/a.tgz': content });
    const wanted = { name: 'a', url: url('/a.tgz'), sha256: sha256(content) };
    const paths = await using(root, (downloads) =>
      Effect.andThen(
        downloads.get(wanted),
        Effect.all(
          Array.from({ length: 8 }, () => downloads.getUnpacked(wanted)),
          { concurrency: 'unbounded' },
        ),
      ),
    );
    expect(new Set(paths).size).toBe(1);
    expect(readdirSync(dirname(paths[0]!))).toHaveLength(3);
    expect(readdirSync(join(root, 'downloads'))).toHaveLength(1);
  });

  it('refuses what is not an archive', async () => {
    const { url } = await site({ '/a.js': SERVER });
    const error = await using(emptyPlace(), (downloads) =>
      Effect.flip(
        downloads.getUnpacked({
          name: 'a',
          url: url('/a.js'),
          sha256: sha256(SERVER),
        }),
      ),
    );
    expect(error.reason).toBe('not-unpacked');
  });
});

describe('list and cleanUp', () => {
  it('deletes only what nobody got for that long', async () => {
    const root = emptyPlace();
    const { url } = await site({ '/a.js': 'a', '/b.js': 'bb' });
    const a = { name: 'a', url: url('/a.js'), sha256: sha256('a') };
    const b = { name: 'b', url: url('/b.js'), sha256: sha256('bb') };
    const { listed, deleted, left } = await using(root, (downloads) =>
      Effect.gen(function* () {
        yield* TestClock.adjust('1 day');
        yield* downloads.get(a);
        yield* downloads.get(b);
        yield* TestClock.adjust('20 days');
        yield* downloads.get(a);
        yield* TestClock.adjust('20 days');
        const listed = yield* downloads.list;
        const deleted = yield* downloads.cleanUp({ unusedFor: '30 days' });
        return { listed, deleted, left: yield* downloads.list };
      }).pipe(Effect.provide(TestClock.layer())),
    );
    expect(listed.map(({ name, size }) => [name, size])).toEqual([
      ['a', 1],
      ['b', 2],
    ]);
    expect(deleted.map(({ name }) => name)).toEqual(['b']);
    expect(left.map(({ name }) => name)).toEqual(['a']);
    expect(readdirSync(join(root, 'downloads'))).toHaveLength(1);
  });

  it('deletes what a crash left half done, not what is still arriving', async () => {
    const root = emptyPlace();
    const here = join(root, 'downloads');
    mkdirSync(join(here, '.old'), { recursive: true });
    mkdirSync(join(here, '.new'));
    utimesSync(join(here, '.old'), 1, 1);
    await Effect.runPromise(
      Effect.flatMap(Downloads, (downloads) =>
        downloads.cleanUp({ unusedFor: '30 days' }),
      ).pipe(
        Effect.provide(downloadsLayer.pipe(Layer.provide(folderLayer(root)))),
      ),
    );
    expect(readdirSync(here)).toEqual(['.new']);
  });
});

it('gives the SHA-256 of any file', async () => {
  const file = join(emptyPlace(), 'a.js');
  writeFileSync(file, SERVER);
  expect(await using(emptyPlace(), ({ sha256: of }) => of(file))).toBe(
    sha256(SERVER),
  );
});
