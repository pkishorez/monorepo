import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Context, Effect, Fiber, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { APP_PATH } from '@kestack/connect-sdk/contract';
import { client, route } from '@kestack/rpc-toolkit/rpc/websocket';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { todosTable } from '../../../db/index.ts';
import { TodosContract } from '../contract/index.ts';
import { handlersForTodosUi } from '../real/index.ts';

const KEY = 'the-key';

const todosServer = Effect.gen(function* () {
  const served = yield* Layer.build(
    HttpRouter.serve(
      route(TodosContract, handlersForTodosUi, { path: APP_PATH, key: KEY }),
      { disableLogger: true, disableListenLog: true },
    ).pipe(
      Layer.provide([Memory.bind(todosTable).layer, defaultBroadcaster]),
      Layer.provideMerge(
        NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
      ),
    ),
  );
  const address = HttpServer.formatAddress(
    Context.get(served, HttpServer.HttpServer).address,
  );
  const context = yield* Layer.build(
    client(TodosContract, {
      url: `${address}${APP_PATH}`,
      key: KEY,
      retryTransientErrors: false,
    }),
  );
  return yield* RpcClient.make(TodosContract).pipe(
    Effect.provide(Layer.succeedContext(context)),
  );
});

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('10 seconds')));

const titles = (
  todos: ReadonlyArray<{ readonly value: { readonly title: string } }>,
) => todos.map(({ value }) => value.title);

describe('handlersForTodosUi', () => {
  it('adds a todo, not done, and reads it back', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* todosServer;
        const added = yield* todos.AddTodo({
          todoId: 't1',
          title: 'Buy milk',
          createdAt: '2026-12-21T09:00:00.000Z',
        });
        expect(added.value).toMatchObject({ title: 'Buy milk', done: false });
        expect(titles(yield* todos.TodosAfter({ after: null }))).toEqual([
          'Buy milk',
        ]);
      }),
    ));

  it('marks a todo done, and deletes it as a tombstone', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* todosServer;
        const added = yield* todos.AddTodo({
          todoId: 't1',
          title: 'Buy milk',
          createdAt: '2026-12-21T09:00:00.000Z',
        });
        const done = yield* todos.UpdateTodo({ todoId: 't1', done: true });
        expect(done.value.done).toBe(true);
        const deleted = yield* todos.DeleteTodo({ todoId: 't1' });
        expect(deleted.meta._d).toBe(true);
        const after = yield* todos.TodosAfter({ after: added.meta._u });
        expect(after.map(({ meta }) => meta._d)).toEqual([true]);
      }),
    ));

  it('refuses to change a todo that is not there', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* todosServer;
        const exit = yield* Effect.exit(
          todos.UpdateTodo({ todoId: 'nope', done: true }),
        );
        expect(exit._tag).toBe('Failure');
      }),
    ));

  it('refuses a second todo with the same id, and says why', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* todosServer;
        const todo = { todoId: 't1', title: 'Once', createdAt: '2026-12-21' };
        yield* todos.AddTodo(todo);
        const refused = yield* Effect.flip(todos.AddTodo(todo));
        expect(refused._tag).toBe('Refused');
        expect(refused._tag === 'Refused' ? refused.why : '').not.toBe('');
      }),
    ));

  it('sends what is there, then each change, to a live subscriber', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* todosServer;
        yield* todos.AddTodo({
          todoId: 't1',
          title: 'Buy milk',
          createdAt: '2026-12-21T09:00:00.000Z',
        });
        const live = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(todos.Todos({ after: null }), 2)),
          { startImmediately: true },
        );
        yield* Effect.sleep('50 millis');
        yield* todos.AddTodo({
          todoId: 't2',
          title: 'Call Ada',
          createdAt: '2026-12-21T09:01:00.000Z',
        });
        const batches = yield* Fiber.join(live);
        expect(batches.map(titles)).toEqual([['Buy milk'], ['Call Ada']]);
      }),
    ));
});
