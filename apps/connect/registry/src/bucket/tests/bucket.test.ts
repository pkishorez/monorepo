import { Effect, Exit, Stream } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server as httpServer } from '@kestack/rpc-toolkit/rpc/http';
import {
  fileOfPath,
  fileResponse,
  IMMUTABLE,
  isRpcPath,
  RegistryApi,
  RegistryClient,
} from '../../contract/index.js';
import { buildPackage, serve } from '../../contract/tests/fixtures/package.js';
import {
  type Bucket,
  cloudRegistry,
  handlers,
  memoryBucket,
  packageKey,
} from '../index.js';

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const failureOf = async <A, E>(effect: Effect.Effect<A, E>) => {
  const exit = await Effect.runPromiseExit(effect);
  return Exit.isFailure(exit) ? JSON.stringify(exit.cause) : 'succeeded';
};

const answer = (bucket: Bucket) => {
  const registry = cloudRegistry(bucket);
  const rpc = httpServer(RegistryApi, handlers(registry));
  return (request: Request) => {
    const { pathname } = new URL(request.url);
    if (isRpcPath(pathname)) return rpc(request);
    const at = fileOfPath(pathname);
    return at === null
      ? Promise.resolve(fileResponse(null))
      : run(registry.file(at.hash, at.file)).then(fileResponse);
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the Cloud registry', () => {
  it('publishes a Package once, plugin.json last', async () => {
    const bucket = memoryBucket();
    const registry = cloudRegistry(bucket);
    const notes = buildPackage('notes', { ui: true });
    const first = await run(registry.publish(notes.files));
    expect(first.hash).toBe(notes.hash);
    expect(first.uploaded.at(-1)).toBe('plugin.json');
    expect([...first.uploaded].sort()).toEqual(
      ['plugin.json', 'server.mjs', 'ui.css', 'ui.mjs'].sort(),
    );
    expect(first.listing.ui).toEqual({ component: true, html: false });
    const stored = bucket.entries.get(packageKey(notes.hash, 'server.mjs'))!;
    expect(stored.cacheControl).toBe(IMMUTABLE);
    expect(stored.contentType).toMatch(/^text\/javascript/);
    expect((await run(registry.publish(notes.files))).uploaded).toEqual([]);
  });

  it('refuses to publish a Package whose files are not the ones it names', async () => {
    const registry = cloudRegistry(memoryBucket());
    const notes = buildPackage('notes');
    expect(
      await failureOf(
        registry.publish({ ...notes.files, 'server.mjs': new Uint8Array([1]) }),
      ),
    ).toMatch(/server\.mjs has sha256/);
  });

  it('lists what its index says, and indexes only published Packages', async () => {
    const registry = cloudRegistry(memoryBucket());
    expect(await run(registry.list)).toEqual([]);
    const todos = await run(registry.publish(buildPackage('todos').files));
    const notes = await run(registry.publish(buildPackage('notes').files));
    await run(registry.writeIndex([todos.listing, notes.listing]));
    expect((await run(registry.list)).map((listing) => listing.name)).toEqual([
      'notes',
      'todos',
    ]);
    const unpublished = { ...todos.listing, hash: 'c'.repeat(64) };
    expect(await failureOf(registry.writeIndex([unpublished]))).toMatch(
      /not published/,
    );
  });

  it('serves a file of a Package by hash, typed and for good', async () => {
    const registry = cloudRegistry(memoryBucket());
    const notes = buildPackage('notes', { html: true });
    await run(registry.publish(notes.files));
    const page = await run(registry.file(notes.hash, 'ui.html'));
    expect(page?.contentType).toMatch(/^text\/html/);
    expect(page?.cacheControl).toBe(IMMUTABLE);
    expect(await fileResponse(page).text()).toBe('<p>notes</p>');
    expect(await run(registry.file(notes.hash, 'ui.mjs'))).toBeNull();
    expect(await run(registry.file('nope', 'ui.html'))).toBeNull();
    expect(await run(registry.file(notes.hash, '../index.json'))).toBeNull();
  });

  it('prunes every Package not kept, page by page', async () => {
    const bucket = memoryBucket({ page: 2 });
    const registry = cloudRegistry(bucket);
    const kept = await run(registry.publish(buildPackage('notes').files));
    const old = await run(
      registry.publish(buildPackage('notes', { about: 'Older.' }).files),
    );
    const other = await run(
      registry.publish(buildPackage('todos', { ui: true }).files),
    );
    await run(registry.writeIndex([kept.listing]));
    const removed = await run(registry.prune([kept.hash]));
    expect(removed).toEqual([old.hash, other.hash].sort());
    expect(
      [...bucket.entries.keys()]
        .filter((key) => key.startsWith('packages/'))
        .sort(),
    ).toEqual(
      [
        packageKey(kept.hash, 'plugin.json'),
        packageKey(kept.hash, 'server.mjs'),
      ].sort(),
    );
    expect(bucket.entries.has('index.json')).toBe(true);
  });
});

describe('a Registry client', () => {
  it('lists a registry and fetches its files, each verified', async () => {
    const bucket = memoryBucket();
    const registry = cloudRegistry(bucket);
    const notes = await run(
      registry.publish(buildPackage('notes', { ui: true }).files),
    );
    await run(registry.writeIndex([notes.listing]));
    const origin = serve(answer(bucket));

    const program = Effect.gen(function* () {
      const client = yield* RegistryClient;
      const listed = yield* Stream.runCollect(client.list);
      const ui = yield* client.file(notes.hash, 'ui.mjs');
      return { listed, ui: new TextDecoder().decode(ui) };
    }).pipe(Effect.provide(RegistryClient.layer(origin)));
    const { listed, ui } = await run(program);
    expect(listed).toEqual([[notes.listing]]);
    expect(ui).toBe(`export const ui = 'notes';`);

    bucket.entries.set(packageKey(notes.hash, 'ui.mjs'), {
      ...bucket.entries.get(packageKey(notes.hash, 'ui.mjs'))!,
      bytes: new TextEncoder().encode('tampered'),
    });
    const tampered = RegistryClient.use((client) =>
      client.file(notes.hash, 'ui.mjs'),
    ).pipe(Effect.provide(RegistryClient.layer(origin)));
    expect(await failureOf(tampered)).toMatch(/ui\.mjs has sha256/);
  });

  it('says a registry that cannot be reached is unreachable', async () => {
    serve(() => Promise.reject(new Error('connection refused')));
    const program = RegistryClient.use((client) =>
      client.package('a'.repeat(64)),
    ).pipe(Effect.provide(RegistryClient.layer('https://gone.test')));
    expect(await failureOf(program)).toMatch(/FetchFailed/);
  });
});
