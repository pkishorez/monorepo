import { Effect, Fiber, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { openAppServer } from '@kestack/connect-sdk/fake';
import { todosServer } from '../../../index.ts';

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('10 seconds')));

const titles = (
  todos: ReadonlyArray<{ readonly value: { readonly title: string } }>,
) => todos.map(({ value }) => value.title);

describe('the todos server', () => {
  it('adds a todo, not done, and reads it back', () =>
    run(
      Effect.gen(function* () {
        const { calls: todos } = yield* openAppServer(todosServer);
        const added = yield* todos.AddTodo({
          todoId: 't1',
          title: 'Buy milk',
          done: false,
          createdAt: '2026-12-21T09:00:00.000Z',
        });
        expect(added.value).toMatchObject({ title: 'Buy milk', done: false });
        const [there] = yield* todos
          .Todos({ after: null })
          .pipe(Stream.take(1), Stream.runCollect);
        expect(titles(there ?? [])).toEqual(['Buy milk']);
      }),
    ));

  it('marks a todo done, and deletes it as a tombstone', () =>
    run(
      Effect.gen(function* () {
        const { calls: todos } = yield* openAppServer(todosServer);
        const added = yield* todos.AddTodo({
          todoId: 't1',
          title: 'Buy milk',
          done: false,
          createdAt: '2026-12-21T09:00:00.000Z',
        });
        const done = yield* todos.UpdateTodo({ todoId: 't1', done: true });
        expect(done.value.done).toBe(true);
        const deleted = yield* todos.DeleteTodo({ todoId: 't1' });
        expect(deleted.meta._d).toBe(true);
        const [after] = yield* todos
          .Todos({ after: added.meta._u })
          .pipe(Stream.take(1), Stream.runCollect);
        expect(after?.map(({ meta }) => meta._d)).toEqual([true]);
      }),
    ));

  it('refuses to change a todo that is not there', () =>
    run(
      Effect.gen(function* () {
        const { calls: todos } = yield* openAppServer(todosServer);
        const exit = yield* Effect.exit(
          todos.UpdateTodo({ todoId: 'nope', done: true }),
        );
        expect(exit._tag).toBe('Failure');
      }),
    ));

  it('answers the same when a change is sent again, as its answer may be lost', () =>
    run(
      Effect.gen(function* () {
        const { calls: todos } = yield* openAppServer(todosServer);
        const todo = {
          todoId: 't1',
          title: 'Once',
          done: false,
          createdAt: '2026-12-21',
        };
        const added = yield* todos.AddTodo(todo);
        expect(yield* todos.AddTodo(todo)).toEqual(added);
        yield* todos.DeleteTodo({ todoId: 't1' });
        const again = yield* todos.DeleteTodo({ todoId: 't1' });
        expect(again.meta._d).toBe(true);
      }),
    ));

  it('sends what is there, then each change, to a live subscriber', () =>
    run(
      Effect.gen(function* () {
        const { calls: todos } = yield* openAppServer(todosServer);
        yield* todos.AddTodo({
          todoId: 't1',
          title: 'Buy milk',
          done: false,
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
          done: false,
          createdAt: '2026-12-21T09:01:00.000Z',
        });
        const batches = yield* Fiber.join(live);
        expect(batches.map(titles)).toEqual([['Buy milk'], ['Call Ada']]);
      }),
    ));

  it('lets an AI add with a title alone, look it up, change it and delete it', () =>
    run(
      Effect.gen(function* () {
        const { tools, askTool } = yield* openAppServer(todosServer);
        expect(tools.map(({ name }) => name)).toEqual([
          'list_todos',
          'show_todos',
          'add_todo',
          'update_todo',
          'delete_todo',
        ]);
        yield* askTool('add_todo', { title: 'Buy milk' });
        const listed = yield* askTool('list_todos');
        expect(listed.structuredContent).toMatchObject({
          total: 1,
          rows: [{ title: 'Buy milk', done: false }],
        });
        const { rows } = listed.structuredContent as {
          readonly rows: ReadonlyArray<{ readonly todoId: string }>;
        };
        const [{ todoId } = { todoId: '' }] = rows;
        expect(
          (yield* askTool('update_todo', { todoId, done: true }))
            .structuredContent,
        ).toMatchObject({ title: 'Buy milk', done: true });
        expect(
          (yield* askTool('show_todos', { todoIds: [todoId] }))
            .structuredContent,
        ).toEqual({
          collection: 'Todos',
          cards: [
            { id: todoId, title: 'Buy milk', line: 'Done', picture: null },
          ],
        });
        for (const [name, args] of [
          ['add_todo', { title: ' ' }],
          ['update_todo', { todoId, title: '' }],
        ] as const)
          expect(yield* askTool(name, args)).toMatchObject({
            isError: true,
            content: [{ text: 'A todo needs a title' }],
          });
        yield* askTool('delete_todo', { todoId });
        expect((yield* askTool('list_todos')).structuredContent).toEqual({
          total: 0,
          rows: [],
        });
      }),
    ));
});
