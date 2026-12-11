import 'fake-indexeddb/auto';
import { Effect, type Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Store as StoreTag } from '../shared/store/index.js';
import { IdbStore } from '../store/idb/index.js';
import { MemoryStore } from '../store/memory/index.js';
import {
  entry,
  Entry,
  eventually,
  idsOf,
  makeBackend,
  makeTab,
  run,
  start,
} from './fixtures.js';

/*
 * Two tabs over one Store: one fetches a Window, holding its lock, and the
 * other shows what it stores, heard through the Store's Channel. When the
 * fetching tab lets the Window go, the other takes over.
 */

const stores: ReadonlyArray<
  readonly [
    string,
    () => readonly [Layer.Layer<StoreTag>, Layer.Layer<StoreTag>],
  ]
> = [
  [
    'memory',
    () => {
      const shared = MemoryStore.make();
      return [shared, shared];
    },
  ],
  [
    'IndexedDB',
    () => {
      const name = `tabs-${crypto.randomUUID()}`;
      // Each tab makes its own Store, as each browser tab loads its own code.
      return [IdbStore.make({ name }), IdbStore.make({ name })];
    },
  ],
];

describe.each(stores)('two tabs on %s', (_, makeStores) => {
  it('fetch a Window once, both show it, and the other takes over when the first lets go', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Entry, entry('e1', 'w1', 1));
        const [storeA, storeB] = makeStores();
        const a = makeTab(backend, { gcTime: 30 });
        const b = makeTab(backend, { gcTime: 30 });
        const pageA = yield* start(a, storeA);
        yield* eventually(() => expect(idsOf(pageA.entries())).toEqual(['e1']));
        const pageB = yield* start(b, storeB);
        yield* eventually(() => expect(idsOf(pageB.entries())).toEqual(['e1']));
        // B waits on A's lock: fresh, as another tab fetches it.
        yield* eventually(() =>
          expect(pageB.entries().value).toMatchObject({
            _tag: 'Success',
            stale: false,
          }),
        );
        yield* Effect.sleep('100 millis');
        expect(a.readsOf('w1')).toBeGreaterThan(1);
        expect(b.readsOf('w1')).toBe(0);

        // What A fetches, B hears.
        backend.put(Entry, entry('e2', 'w1', 2));
        yield* eventually(() =>
          expect(idsOf(pageB.entries())).toEqual(['e2', 'e1']),
        );
        expect(b.readsOf('w1')).toBe(0);

        // A lets the Window go: after its GC Time, B fetches it.
        pageA.send({ _tag: 'Picked', walletId: 'w2' });
        yield* eventually(() => expect(b.readsOf('w1')).toBeGreaterThan(0));
        backend.put(Entry, entry('e3', 'w1', 3));
        yield* eventually(() =>
          expect(idsOf(pageB.entries())).toEqual(['e3', 'e2', 'e1']),
        );
      }),
    ));
});
