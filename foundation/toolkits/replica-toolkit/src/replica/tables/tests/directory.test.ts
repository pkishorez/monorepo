import { Deferred, Effect, Fiber, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { ReplicaStorageError } from '../../../contract/index.js';
import { Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Sync } from '../index.js';
import {
  AccountGroup,
  eventually,
  live,
  memory,
  run,
  sourceInfo,
  storageWith,
  tick,
} from './fixtures.js';

const Row = Schema.Struct({
  id: Schema.String,
  account: Schema.String,
  number: Schema.Number,
});
type Row = typeof Row.Type;

const row = (number: number, account = 'a'): Row => ({
  id: 'one',
  account,
  number,
});

const pause = Effect.gen(function* () {
  for (let at = 0; at < 20; at++) yield* tick;
});

describe('the directory', () => {
  it('leaves a stored Single in another tab with its fetched value after a clear', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Name = Replica.single('name', {
          group: AccountGroup,
          schema: Schema.Struct({ name: Schema.String }),
          staleTime: '1 hour',
          fetch: () => Effect.sync(() => ({ name: `n${++fetches}` })),
        });
        const shared = ReplicaMemory.shared();
        const tab = () =>
          Layer.build(Name.layer.pipe(Layer.provideMerge(shared.layer())));
        const first = yield* tab();
        const second = yield* tab();
        const view = yield* Effect.gen(function* () {
          const name = yield* Name;
          return yield* live<{ name: string }>(name.at({ account: 'a' }));
        }).pipe(Effect.provideContext(second));
        yield* eventually(() =>
          expect(view.toArray.map((each) => each.name)).toEqual(['n1']),
        );
        yield* AccountGroup.effect
          .clear({ account: 'a' })
          .pipe(Effect.provideContext(first));
        yield* pause;
        yield* eventually(() => expect(view.toArray).toHaveLength(1));
        yield* pause;
        expect(view.toArray).toHaveLength(1);
      }),
    ));

  it('keeps a table until a write queued while it was pruned has landed', () =>
    run(
      Effect.gen(function* () {
        const proceed = Deferred.makeUnsafe<void>();
        let gated = false;
        const storage = storageWith(memory(), (found) => ({
          write: (change) =>
            gated
              ? Effect.andThen(Deferred.await(proceed), found.write(change))
              : found.write(change),
        }));
        const Rows = Replica.collection('rows', {
          schema: Row,
          id: 'id',
          gcTime: '0 millis',
        });
        const app = yield* Layer.build(
          Rows.layer.pipe(Layer.provideMerge(storage)),
        );
        yield* Effect.gen(function* () {
          const rows = yield* Rows;
          yield* Rows.effect.upsert([row(1)]);
          const source = rows.at();
          const [table] = yield* sourceInfo(source).tables;
          let queued = false;
          table!.watch((changes) => {
            if (queued || !changes.some(({ _tag }) => _tag === 'remove'))
              return;
            queued = true;
            gated = true;
            Effect.runFork(
              Rows.effect.upsert([row(2)]).pipe(Effect.provideContext(app)),
            );
          });
          yield* Effect.scoped(live<Row>(source));
          yield* eventually(() => expect(queued).toBe(true));
          yield* pause;
          const remount = yield* Effect.forkChild(live<Row>(rows.at()), {
            startImmediately: true,
          });
          yield* pause;
          gated = false;
          yield* Deferred.succeed(proceed, undefined);
          const view = yield* Fiber.join(remount);
          yield* eventually(() =>
            expect(view.toArray.map((each) => each.number)).toEqual([2]),
          );
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('shares one live table between two services over one storage', () =>
    run(
      Effect.gen(function* () {
        const Rows = Replica.collection('rows', { schema: Row, id: 'id' });
        const storage = Layer.succeedContext(yield* Layer.build(memory()));
        const first = yield* Layer.build(
          Rows.layer.pipe(Layer.provideMerge(storage)),
        );
        const second = yield* Layer.build(
          Rows.layer.pipe(Layer.provideMerge(storage)),
        );
        const views = yield* Effect.all(
          [first, second].map((context) =>
            Effect.flatMap(Effect.provideContext(Rows, context), (rows) =>
              live<Row>(rows.at()),
            ),
          ),
        );
        yield* Rows.effect.upsert([row(1)]).pipe(Effect.provideContext(first));
        yield* eventually(() => {
          for (const view of views)
            expect(view.toArray.map((each) => each.number)).toEqual([1]);
        });
        yield* Rows.effect.upsert([row(2)]).pipe(Effect.provideContext(second));
        yield* eventually(() => {
          for (const view of views)
            expect(view.toArray.map((each) => each.number)).toEqual([2]);
        });
        const Other = Replica.collection('rows', {
          schema: Row,
          id: 'id',
          gcTime: '1 hour',
        });
        const other = yield* Layer.build(
          Other.layer.pipe(Layer.provideMerge(storage)),
        );
        const service = yield* Effect.provideContext(Other, other);
        expect(() => service.at()).toThrow(
          'two definitions open the table rows',
        );
      }),
    ));

  it('tells a group source mounted again tables opened after it was cached again', () =>
    run(
      Effect.gen(function* () {
        const Tasks = Replica.collection('tasks', {
          group: AccountGroup,
          schema: Row,
          id: 'id',
        });
        const app = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const original = tasks.group({});
          yield* Effect.promise(() => original.cleanup());
          const cached = tasks.group({});
          expect(cached).not.toBe(original);
          const view = yield* live<Row>(original);
          yield* live<Row>(tasks.at({ account: 'b' }));
          yield* Tasks.effect.upsert({ account: 'b' }, [row(1, 'b')]);
          yield* eventually(() =>
            expect(view.toArray.map((each) => each.account)).toEqual(['b']),
          );
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('clears a disk read failure once a fetch restores the rows', () =>
    run(
      Effect.gen(function* () {
        let failed = false;
        const storage = storageWith(memory(), (found) => ({
          read: (filter) => {
            if (failed) return found.read(filter);
            failed = true;
            return Effect.fail(
              new ReplicaStorageError({ message: 'disk read failed' }),
            );
          },
        }));
        const Rows = Replica.collection('rows', {
          schema: Row,
          id: 'id',
          sync: () =>
            Sync.snapshot<Row>({ fetch: () => Effect.succeed([row(1)]) }),
        });
        const app = yield* Layer.build(
          Rows.layer.pipe(Layer.provideMerge(storage)),
        );
        const Everything = Replica.query('everything', {
          requires: { rows: Rows },
          args: Schema.Struct({}),
          query:
            (_, { rows }) =>
            (q) =>
              q.from({ row: rows.at() }),
        });
        const result = yield* Everything.effect
          .snapshot({})
          .pipe(Effect.provide(app));
        expect(failed).toBe(true);
        expect(result).toMatchObject({ _tag: 'Success', value: [row(1)] });
      }),
    ));
});
