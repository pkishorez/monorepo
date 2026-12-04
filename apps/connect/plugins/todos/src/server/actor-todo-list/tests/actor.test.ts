import {
  type Context,
  Deferred,
  Effect,
  Fiber,
  Layer,
  type Scope,
  Stream,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { ConnectServerHost } from '@kestack/connect-plugin';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { todosTable } from '../../db/index.ts';
import { TodoList } from '../index.ts';

type Table = Context.Context<StdTableService<'todos'>>;

const host = ConnectServerHost.of({
  table: () => Effect.die('the tree is handed its table'),
  status: () => Effect.void,
  directory: Stream.empty,
  assets: {
    ref: (file) => `assets/${file}`,
    list: Effect.succeed(['assets/plan.png']),
  },
});

const started = (table: Effect.Effect<Table>) =>
  Runtime.scoped(TodoList, {
    layer: Layer.mergeAll(
      Layer.effectContext(table),
      Layer.succeed(ConnectServerHost, host),
    ),
  });

const unreadable = Layer.effect(
  StdTableService(todosTable.logicalName),
  Effect.map(StdTableService(todosTable.logicalName), (table) => {
    const gone = () => Effect.die(new Error('The disk is gone'));
    return {
      ...table,
      contract: {
        ...table.contract,
        getItem: gone,
        queryItems: gone,
        scanItems: gone,
      },
    };
  }),
).pipe(Layer.provide(Memory.bind(todosTable).layer));

const run = <A, E>(test: (table: Table) => Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(Layer.build(Memory.bind(todosTable).layer), test),
    ),
  );

const opened = (table: Table) =>
  Effect.map(
    started(Effect.succeed(table)),
    (runtime) => runtime.root.operations,
  );

describe('the TodoList', () => {
  it('lists the to-dos newest first', () =>
    run((table) =>
      Effect.gen(function* () {
        const todos = yield* opened(table);
        yield* todos.add({ title: 'Buy milk' });
        yield* Effect.sleep('2 millis');
        yield* todos.add({ title: 'Call Ada' });
        const all = yield* todos.list();
        expect(all.map(({ title }) => title)).toEqual(['Call Ada', 'Buy milk']);
        expect(all.every(({ done }) => !done)).toBe(true);
      }),
    ));

  it('marks one done and not done again, and removes one', () =>
    run((table) =>
      Effect.gen(function* () {
        const todos = yield* opened(table);
        const milk = yield* todos.add({ title: 'Buy milk' });
        expect((yield* todos.setDone({ id: milk.id, done: true })).done).toBe(
          true,
        );
        expect((yield* todos.setDone({ id: milk.id, done: false })).done).toBe(
          false,
        );
        yield* todos.remove({ id: milk.id });
        expect(yield* todos.list()).toEqual([]);
      }),
    ));

  it('refuses a to-do it does not have, or one removed', () =>
    run((table) =>
      Effect.gen(function* () {
        const todos = yield* opened(table);
        const missing = yield* Effect.flip(
          todos.setDone({ id: 'nope', done: true }),
        );
        expect(missing._tag).toBe('TodoNotFound');
        const milk = yield* todos.add({ title: 'Buy milk' });
        yield* todos.remove({ id: milk.id });
        expect((yield* Effect.flip(todos.remove({ id: milk.id })))._tag).toBe(
          'TodoNotFound',
        );
      }),
    ));

  it('watches the whole list now, then after every change', () =>
    run((table) =>
      Effect.gen(function* () {
        const todos = yield* opened(table);
        yield* todos.add({ title: 'Buy milk' });
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(todos.watch(), 3)),
        );
        yield* Effect.sleep('10 millis');
        const call = yield* todos.add({ title: 'Call Ada' });
        yield* todos.setDone({ id: call.id, done: true });
        const lists = Array.from(yield* Fiber.join(seen));
        expect(lists.map((list) => list.length)).toEqual([1, 2, 2]);
        expect(lists[2]!.find(({ id }) => id === call.id)?.done).toBe(true);
      }),
    ));

  it('lists the refs of its assets, from its host', () =>
    run((table) =>
      Effect.gen(function* () {
        const todos = yield* opened(table);
        expect(yield* todos.assets()).toEqual(['assets/plan.png']);
      }),
    ));
});

describe('while it is Opening', () => {
  it('opens with what its table holds, as after a restart', () =>
    run((table) =>
      Effect.gen(function* () {
        const before = yield* Effect.scoped(
          Effect.gen(function* () {
            const todos = yield* opened(table);
            const milk = yield* todos.add({ title: 'Buy milk' });
            const gone = yield* todos.add({ title: 'Gone soon' });
            yield* todos.remove({ id: gone.id });
            return yield* todos.setDone({ id: milk.id, done: true });
          }),
        );
        const todos = yield* opened(table);
        expect(yield* todos.list()).toEqual([before]);
      }),
    ));

  it('answers what it is asked only once its table is open', () =>
    run((table) =>
      Effect.gen(function* () {
        const handed = yield* Deferred.make<Table>();
        const runtime = yield* started(Deferred.await(handed));
        const todos = runtime.root.operations;
        const adding = yield* Effect.forkChild(
          todos.add({ title: 'Buy milk' }),
        );
        const listing = yield* Effect.forkChild(todos.list());
        yield* Effect.sleep('10 millis');
        expect(runtime.root._tag).toBe('Opening');
        expect(adding.pollUnsafe()).toBeUndefined();
        expect(listing.pollUnsafe()).toBeUndefined();
        yield* Deferred.succeed(handed, table);
        const milk = yield* Fiber.join(adding);
        expect(runtime.root._tag).toBe('Open');
        expect(yield* todos.list()).toEqual([milk]);
        yield* Fiber.join(listing);
      }),
    ));

  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const runtime = yield* Runtime.scoped(TodoList, {
            layer: Layer.merge(
              unreadable,
              Layer.succeed(ConnectServerHost, host),
            ),
          });
          const asked = yield* Effect.exit(runtime.root.operations.list());
          expect(runtime.root._tag).toBe('Failed');
          expect(String(asked)).toContain('The to-dos could not be read');
        }),
      ),
    ));
});
