import 'fake-indexeddb/auto';
import { Deferred, Effect, Fiber, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { ReplicaStorageError } from '../../../contract/index.js';
import type { ReplicaStorage } from '../../../contract/index.js';
import { Replica } from '../../../index.js';
import { ReplicaIdb } from '../../../storage/idb.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { RootGroup, mount, run, sourceInfo, storageWith } from './fixtures.js';

const Row = Schema.Struct({ id: Schema.String, number: Schema.Number });
const row = (number: number) => ({ id: 'one', number });

type Storage = Layer.Layer<ReplicaStorage>;

const increments = (storage: Storage) =>
  run(
    Effect.gen(function* () {
      const Rows = Replica.collection('rows', { schema: Row, id: 'id' });
      const app = yield* Layer.build(
        Rows.layer.pipe(Layer.provideMerge(storage)),
      );
      yield* Effect.provide(
        Effect.gen(function* () {
          yield* Rows.effect.upsert([row(0)]);
          yield* Effect.all(
            [
              Rows.effect.update('one', (draft) => ({
                ...draft,
                number: draft.number + 1,
              })),
              Rows.effect.update('one', (draft) => ({
                ...draft,
                number: draft.number + 1,
              })),
            ],
            { concurrency: 'unbounded' },
          );
          const view = (yield* Rows).at();
          yield* mount(view);
          expect(view.get('one')).toMatchObject(row(2));
        }),
        app,
      );
    }),
  );

let next = 0;

describe('the rows of a table', () => {
  it('keeps both of two concurrent updates in memory', () =>
    increments(ReplicaMemory.layer()));

  it('keeps both of two concurrent updates in IndexedDB', () =>
    increments(
      ReplicaIdb.layer({ prefix: `increments-${++next}`, multiTab: false }),
    ));

  it('never shows a row read before a clear that landed during the read', () =>
    run(
      Effect.gen(function* () {
        const Rows = Replica.collection('rows', { schema: Row, id: 'id' });
        const captured = Deferred.makeUnsafe<void>();
        const proceed = Deferred.makeUnsafe<void>();
        let pause = false;
        const storage = storageWith(ReplicaMemory.layer(), (found) => ({
          read: (filter) =>
            Effect.tap(found.read(filter), () =>
              pause
                ? Effect.andThen(
                    Deferred.succeed(captured, undefined),
                    Deferred.await(proceed),
                  )
                : Effect.void,
            ),
        }));
        const app = yield* Layer.build(
          Rows.layer.pipe(Layer.provideMerge(storage)),
        );
        yield* Effect.provide(
          Effect.gen(function* () {
            yield* Rows.effect.upsert([row(1)]);
            const view = (yield* Rows).at();
            yield* mount(view);
            const [table] = yield* sourceInfo(view).tables;
            expect(view.get('one')).toMatchObject(row(1));
            pause = true;
            const reloading = yield* Effect.forkChild(table!.reload, {
              startImmediately: true,
            });
            yield* Deferred.await(captured);
            pause = false;
            yield* RootGroup.effect.clear();
            expect(view.get('one')).toBeUndefined();
            yield* Deferred.succeed(proceed, undefined);
            yield* Fiber.join(reloading);
            expect(view.get('one')).toBeUndefined();
          }),
          app,
        );
      }),
    ));

  it('fails a cached-only read whose disk read fails', () =>
    run(
      Effect.gen(function* () {
        const Rows = Replica.collection('rows', { schema: Row, id: 'id' });
        const failure = new ReplicaStorageError({
          message: 'disk read failed',
        });
        const storage = storageWith(ReplicaMemory.layer(), () => ({
          read: () => Effect.fail(failure),
        }));
        const app = yield* Layer.build(
          Rows.layer.pipe(Layer.provideMerge(storage)),
        );
        const Cached = Replica.query('cached', {
          requires: { rows: Rows },
          args: Schema.Struct({}),
          query:
            (_, { rows }) =>
            (q) =>
              q.from({ row: rows.at().cachedOnly() }),
        });
        const result = yield* Cached.effect
          .snapshot({})
          .pipe(Effect.provide(app));
        expect(result).toMatchObject({
          _tag: 'Failure',
          error: { message: 'disk read failed' },
        });
      }),
    ));
});
