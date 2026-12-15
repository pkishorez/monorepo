import 'fake-indexeddb/auto';
import { Context, Effect, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Accepted, LastTab } from '../../../../replica/index.ts';
import { Databases } from '../../../databases/contract/index.ts';
import { type Kept, Storage } from '../../contract/index.ts';
import { storageLayer } from '../index.ts';

const ROOT = 'connect-storage-test';

const APP = 'replica/connect-plugin/account/ada/todos/@1';

const names = async () =>
  (await indexedDB.databases())
    .flatMap(({ name }) => (name === undefined ? [] : [name]))
    .sort();

const make = (name: string, rows: ReadonlyArray<object>) =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('items', { autoIncrement: true });
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('items', 'readwrite');
      for (const row of rows) transaction.objectStore('items').add(row);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
    };
    request.onerror = () => reject(request.error);
  });

const browser = (granted: boolean) => {
  let kept = false;
  Object.defineProperty(globalThis.navigator, 'storage', {
    configurable: true,
    value: {
      estimate: async () => ({ usage: 5_000_000 }),
      persisted: async () => kept,
      persist: async () => (kept = granted),
    },
  });
};

beforeEach(async () => {
  for (const name of await names())
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = request.onerror = resolve;
    });
  await make(`${ROOT}:device`, [{ id: 'ada', name: 'Ada' }]);
  await make(`${ROOT}:doors`, [{ plugin: 'todos' }]);
  await make(APP, [{ x: 1 }]);
  await Effect.gen(function* () {
    for (const account of ['ada', 'bob'])
      yield* LastTab.effect.upsert({ account }, [{ id: 'tab', tab: 'todos' }]);
    yield* Accepted.effect.upsert({ account: 'ada' }, [
      { plugin: 'todos', keys: [], agents: true, files: false, network: false },
    ]);
  }).pipe(
    Effect.provide(
      Layer.merge(LastTab.layer, Accepted.layer).pipe(
        Layer.provide(ReplicaIdb.layer({ prefix: ROOT })),
      ),
    ),
    Effect.runPromise,
  );
});

afterEach(() => {
  Reflect.deleteProperty(globalThis.navigator, 'storage');
});

const storageOn = Effect.map(
  Layer.build(
    storageLayer.pipe(
      Layer.provide(IDB.under(Databases, ROOT)),
      Layer.provide(ReplicaIdb.layer({ prefix: ROOT })),
    ),
  ),
  (built) => Context.get(built, Storage),
);

const first = (storage: Storage['Service']) =>
  storage.kept.pipe(
    Stream.take(1),
    Stream.runCollect,
    Effect.map((all) => [...all][0] as Kept),
  );

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('what the Hub keeps on this device', () => {
  it('measures its own databases and each account’s as one, and nothing of an app’s', async () => {
    browser(true);
    const kept = await run(Effect.flatMap(storageOn, first));
    expect(kept.estimate).toBe(5_000_000);
    expect(kept.persistence).toBe('evictable');
    expect(
      kept.databases.map(({ name, account }) => `${name}:${account ?? ''}`),
    ).toEqual(['device:', 'listing:ada', 'listing:bob']);
    for (const { bytes } of kept.databases) expect(bytes).toBeGreaterThan(0);
  });

  it('says whether the browser keeps it once asked, and when it refuses', async () => {
    browser(true);
    const granted = await run(
      Effect.gen(function* () {
        const storage = yield* storageOn;
        yield* storage.persist;
        return yield* first(storage);
      }),
    );
    expect(granted.persistence).toBe('kept');
    browser(false);
    const refused = await run(
      Effect.gen(function* () {
        const storage = yield* storageOn;
        yield* storage.persist;
        return yield* first(storage);
      }),
    );
    expect(refused.persistence).toBe('refused');
  });

  it('cannot say anything in a browser without the Storage API', async () => {
    const kept = await run(Effect.flatMap(storageOn, first));
    expect(kept.estimate).toBeNull();
    expect(kept.persistence).toBe('unknown');
  });

  it('clears what every account kept, and keeps who is signed in, the doors it owes, and every app’s copy', async () => {
    await run(Effect.flatMap(storageOn, (storage) => storage.clear));
    expect(await names()).toEqual([`${ROOT}:device`, `${ROOT}:doors`, APP]);
  });
});
