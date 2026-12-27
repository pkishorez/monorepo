import { Effect, Fiber, Layer, Option, Stream } from 'effect';
import { expect, it } from 'vitest';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppGroup } from '../../../replica/index.ts';
import { AppStorage } from '../contract/index.ts';
import { appStorageLayer } from '../real/index.ts';

const as = <A, E, R>(app: string, work: Effect.Effect<A, E, R>) =>
  Effect.flatMap(AppStorage, ({ storage }) =>
    Effect.scoped(
      Effect.provide(work, storage(AppGroup.path({ account: 'ada', app }))),
    ),
  );

const rows = Effect.flatMap(ReplicaStorage, ({ open }) =>
  open({ path: 'rows', shape: '1', indexes: [] }),
);

const writes = (id: string) =>
  Effect.flatMap(rows, ({ write }) =>
    write({ put: [{ id, value: { id } }], remove: [], meta: {} }),
  );

const reads = Effect.gen(function* () {
  const listed = yield* (yield* ReplicaStorage).list('');
  const table = yield* rows;
  return { listed, rows: (yield* table.read()).map(({ id }) => id) };
});

const run = <A, E>(
  work: Effect.Effect<A, E, AppStorage | ReplicaStorage>,
): Promise<A> =>
  Effect.runPromise(
    Effect.provide(
      work,
      appStorageLayer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
    ),
  );

it('never lets one App read another’s, or what Connect keeps', () =>
  run(
    Effect.gen(function* () {
      yield* Effect.scoped(writes('connect'));
      yield* as('todos', writes('secret'));
      for (const app of ['notes', '', '..', 'todos/rows', 'todos%2Frows'])
        expect(yield* as(app, reads)).toEqual({ listed: [], rows: [] });
      expect(yield* as('todos', reads)).toEqual({
        listed: ['rows'],
        rows: ['secret'],
      });
    }),
  ));

it('lets an App delete everything of its own, and nothing else', () =>
  run(
    Effect.gen(function* () {
      yield* Effect.scoped(writes('connect'));
      yield* as('todos', writes('one'));
      yield* as('notes', writes('two'));
      yield* as(
        'todos',
        Effect.flatMap(ReplicaStorage, ({ remove }) => remove('')),
      );
      expect((yield* as('todos', reads)).rows).toEqual([]);
      expect((yield* as('notes', reads)).rows).toEqual(['two']);
      expect((yield* Effect.scoped(reads)).rows).toEqual(['connect']);
    }),
  ));

it('never lets one App hear another', () =>
  run(
    Effect.gen(function* () {
      const heard = Effect.flatMap(ReplicaStorage, ({ broadcast }) =>
        Stream.runHead(broadcast.listen('news')),
      );
      const says = Effect.flatMap(ReplicaStorage, ({ broadcast }) =>
        broadcast.send('news', 'hello'),
      );
      const listening = yield* Effect.forkChild(as('todos', heard));
      yield* Effect.sleep('10 millis');
      yield* as('notes', says);
      expect(
        yield* Effect.timeoutOption(Fiber.join(listening), '30 millis'),
      ).toEqual(Option.none());
    }),
  ));
