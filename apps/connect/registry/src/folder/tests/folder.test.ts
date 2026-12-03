import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Exit, Fiber, Layer, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fileOfPath,
  fileResponse,
  type Listings,
} from '../../contract/index.js';
import {
  buildPackage,
  serve,
  writePackage,
} from '../../contract/tests/fixtures/package.js';
import { ComputerRegistry, layer } from '../index.js';

let root = '';
let folder = '';
let cache = '';

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'connect-registry-'));
  folder = join(root, 'computer', 'registry');
  cache = join(root, 'cache');
});

afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});

const inRegistry = <A, E>(
  effect: Effect.Effect<A, E, ComputerRegistry>,
  reserved: ReadonlyArray<string> = [],
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(
        layer({
          folder,
          cache,
          reserved: Effect.succeed(new Set(reserved)),
          every: '20 millis',
        }),
      ),
      Effect.scoped,
    ),
  );

const failureOf = <A, E>(
  effect: Effect.Effect<A, E, ComputerRegistry>,
  reserved: ReadonlyArray<string> = [],
) =>
  inRegistry(Effect.exit(effect), reserved).then((exit) =>
    Exit.isFailure(exit) ? JSON.stringify(exit.cause) : 'succeeded',
  );

const names = (listings: Listings) => listings.map((listing) => listing.name);

describe('a Computer registry', () => {
  it('lists each valid Package by name and skips the rest', async () => {
    writePackage(join(folder, 'todos'), buildPackage('todos'));
    writePackage(join(folder, 'notes'), buildPackage('notes', { ui: true }));
    writePackage(join(folder, 'other'), buildPackage('notes'));
    writePackage(join(folder, 'Caps'), buildPackage('caps'));
    writePackage(join(folder, 'bot'), buildPackage('bot'));
    const changed = buildPackage('board');
    writePackage(join(folder, 'board'), changed);
    writeFileSync(join(folder, 'board', 'server.mjs'), 'changed');
    mkdirSync(join(folder, 'empty'));
    const listed = await inRegistry(
      ComputerRegistry.use((registry) => registry.list),
      ['bot'],
    );
    expect(names(listed)).toEqual(['notes', 'todos']);
    expect(listed[0]!.ui).toEqual({ component: true, html: false });
  });

  it('adds a Package from a folder, replaces it, and removes it', async () => {
    const source = join(root, 'built');
    writePackage(source, buildPackage('notes'));
    const newer = buildPackage('notes', { about: 'Newer.' });
    const listed = await inRegistry(
      Effect.gen(function* () {
        const registry = yield* ComputerRegistry;
        const first = yield* registry.add({ path: source });
        writePackage(source, newer);
        const second = yield* registry.add({ path: source });
        const after = yield* registry.list;
        const removed = yield* registry.remove('notes');
        const again = yield* registry.remove('notes');
        return {
          first,
          second,
          after,
          removed,
          again,
          end: yield* registry.list,
        };
      }),
    );
    expect(listed.first.name).toBe('notes');
    expect(listed.second.hash).toBe(newer.hash);
    expect(listed.after.map((listing) => listing.hash)).toEqual([newer.hash]);
    expect([listed.removed, listed.again]).toEqual([true, false]);
    expect(listed.end).toEqual([]);
  });

  it('refuses a Package named as an official Plugin, or not as it says', async () => {
    const source = join(root, 'built');
    writePackage(source, buildPackage('todos'));
    expect(
      await failureOf(
        ComputerRegistry.use((registry) => registry.add({ path: source })),
        ['todos'],
      ),
    ).toMatch(/NameReserved/);
    writeFileSync(join(source, 'server.mjs'), 'changed');
    expect(
      await failureOf(
        ComputerRegistry.use((registry) => registry.add({ path: source })),
      ),
    ).toMatch(/server\.mjs has sha256/);
    expect(existsSync(join(folder, 'todos'))).toBe(false);
  });

  it('adds a Package from the URL of its plugin.json', async () => {
    const built = buildPackage('notes', { html: true });
    const seen: Array<string> = [];
    serve(async (request) => {
      const { pathname } = new URL(request.url);
      seen.push(pathname);
      const file = pathname.slice('/notes/'.length);
      return Object.hasOwn(built.files, file)
        ? new Response(new Uint8Array(built.files[file]!))
        : new Response('missing', { status: 404 });
    });
    const listing = await inRegistry(
      ComputerRegistry.use((registry) =>
        registry.add({ url: 'https://plugins.test/notes/plugin.json' }),
      ),
    );
    expect(listing.hash).toBe(built.hash);
    expect(seen.sort()).toEqual(
      ['/notes/plugin.json', '/notes/server.mjs', '/notes/ui.html'].sort(),
    );
    expect(readFileSync(join(folder, 'notes', 'ui.html'), 'utf8')).toBe(
      '<p>notes</p>',
    );
  });

  it('tells a watcher each time its Packages change', async () => {
    const seen = await inRegistry(
      Effect.gen(function* () {
        const registry = yield* ComputerRegistry;
        const watching = yield* registry.watch.pipe(
          Stream.take(3),
          Stream.runCollect,
          Effect.forkChild,
        );
        yield* Effect.sleep('50 millis');
        writePackage(join(folder, 'notes'), buildPackage('notes'));
        yield* Effect.sleep('100 millis');
        rmSync(join(folder, 'notes'), { recursive: true });
        return yield* Fiber.join(watching);
      }),
    );
    expect(seen.map(names)).toEqual([[], ['notes'], []]);
  });

  it('serves a file by hash only while it is the file plugin.json names', async () => {
    const built = buildPackage('notes', { ui: true });
    writePackage(join(folder, 'notes'), built);
    const served = await inRegistry(
      Effect.gen(function* () {
        const registry = yield* ComputerRegistry;
        yield* registry.list;
        const ui = yield* registry.file(built.hash, 'ui.mjs');
        const missing = yield* registry.file(built.hash, 'ui.html');
        writeFileSync(join(folder, 'notes', 'ui.mjs'), 'changed');
        const changed = yield* registry.file(built.hash, 'ui.mjs');
        return { ui, missing, changed };
      }),
    );
    expect(await fileResponse(served.ui).text()).toBe(
      `export const ui = 'notes';`,
    );
    expect(served.ui?.contentType).toMatch(/^text\/javascript/);
    expect(served.missing).toBeNull();
    expect(served.changed).toBeNull();
  });

  it('snapshots a Package into the cache, so later edits leave it as it was', async () => {
    const built = buildPackage('notes');
    writePackage(join(folder, 'notes'), built);
    const result = await inRegistry(
      Effect.gen(function* () {
        const registry = yield* ComputerRegistry;
        const snapshot = yield* registry.snapshot('notes');
        writePackage(
          join(folder, 'notes'),
          buildPackage('notes', { about: 'Edited.' }),
        );
        yield* registry.list;
        const again = yield* registry.snapshot('notes');
        const old = yield* registry.file(built.hash, 'plugin.json');
        return { snapshot, again, old };
      }),
    );
    expect(result.snapshot.hash).toBe(built.hash);
    expect(result.snapshot.path).toBe(join(cache, 'packages', built.hash));
    expect(readFileSync(join(result.snapshot.path, 'server.mjs'), 'utf8')).toBe(
      `export default 'notes';`,
    );
    expect(result.again.hash).not.toBe(built.hash);
    expect(result.old).not.toBeNull();
    expect(
      await failureOf(
        ComputerRegistry.use((registry) => registry.snapshot('gone')),
      ),
    ).toMatch(/NotInRegistry/);
  });

  it('fetches a Package by hash into the cache, verifying every file', async () => {
    const built = buildPackage('todos', { ui: true });
    let tampered = false;
    serve(async (request) => {
      const at = fileOfPath(new URL(request.url).pathname);
      if (at === null || at.hash !== built.hash)
        return new Response('missing', { status: 404 });
      const bytes =
        tampered && at.file === 'ui.mjs'
          ? new TextEncoder().encode('tampered')
          : built.files[at.file]!;
      return new Response(new Uint8Array(bytes));
    });
    const fetched = await inRegistry(
      ComputerRegistry.use((registry) =>
        registry.fetchPackage('https://cloud.test', built.hash),
      ),
    );
    expect(fetched.package.name).toBe('todos');
    expect(existsSync(join(fetched.path, 'ui.css'))).toBe(true);

    rmSync(join(cache, 'packages'), { recursive: true });
    tampered = true;
    expect(
      await failureOf(
        ComputerRegistry.use((registry) =>
          registry.fetchPackage('https://cloud.test', built.hash),
        ),
      ),
    ).toMatch(/ui\.mjs has sha256/);
    expect(existsSync(join(cache, 'packages', built.hash))).toBe(false);
  });

  it('prunes cached Packages no Instance keeps, once they are old enough', async () => {
    const kept = buildPackage('notes');
    const old = buildPackage('todos');
    const fresh = buildPackage('board');
    for (const built of [kept, old, fresh])
      writePackage(join(cache, 'packages', built.hash), built);
    const long = new Date(Date.now() - 2 * 60 * 60 * 1000);
    for (const built of [kept, old])
      utimesSync(join(cache, 'packages', built.hash), long, long);
    const removed = await inRegistry(
      ComputerRegistry.use((registry) => registry.prune([kept.hash])),
    );
    expect(removed).toEqual([old.hash]);
    expect(existsSync(join(cache, 'packages', kept.hash))).toBe(true);
    expect(existsSync(join(cache, 'packages', fresh.hash))).toBe(true);
  });
});

describe('a Computer registry, built as a Layer', () => {
  it('starts with whatever the folder holds', async () => {
    writePackage(join(folder, 'notes'), buildPackage('notes'));
    const first = await Effect.runPromise(
      ComputerRegistry.use((registry) =>
        registry.watch.pipe(Stream.take(1), Stream.runCollect),
      ).pipe(
        Effect.provide(layer({ folder, cache }).pipe(Layer.fresh)),
        Effect.scoped,
      ),
    );
    expect(first.map(names)).toEqual([['notes']]);
  });
});
