import { Effect, Fiber, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import { TodosPlugin } from '../plugin.ts';
import server from '../server/index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const tested = Plugin.test(TodosPlugin, server);

describe('the todos Plugin server', () => {
  it('tells Connect it is opening its to-dos', () =>
    live(
      Effect.gen(function* () {
        const { lines } = yield* tested;
        expect(lines()).toEqual(['Opening its to-dos']);
      }),
    ));

  it('adds, marks and removes a to-do', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const milk = yield* client.add_todo({ title: 'Buy milk' });
        expect(milk).toMatchObject({ title: 'Buy milk', done: false });
        expect((yield* client.set_done({ id: milk.id, done: true })).done).toBe(
          true,
        );
        expect(yield* client.remove_todo({ id: milk.id })).toEqual({
          removed: milk.id,
        });
        const missing = yield* Effect.flip(client.remove_todo({ id: milk.id }));
        expect(missing._tag).toBe('TodoNotFound');
      }),
    ));

  it('lists the newest first', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        yield* client.add_todo({ title: 'First' });
        yield* Effect.sleep('2 millis');
        yield* client.add_todo({ title: 'Second' });
        const { todos } = yield* client.list_todos();
        expect(todos.map(({ title }) => title)).toEqual(['Second', 'First']);
      }),
    ));

  it('trims a title an agent sends, and refuses an empty one', () =>
    live(
      Effect.gen(function* () {
        const { tool } = yield* tested;
        expect(yield* tool('add_todo', { title: '  Call Ada ' })).toMatchObject(
          { title: 'Call Ada' },
        );
        const empty = yield* Effect.exit(tool('add_todo', { title: '   ' }));
        expect(empty._tag).toBe('Failure');
      }),
    ));

  it('streams the list as it changes, an add through MCP included', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(client.watch(), 2)),
        );
        yield* Effect.sleep('20 millis');
        yield* tool('add_todo', { title: 'Call Ada' });
        const lists = Array.from(yield* Fiber.join(seen));
        expect(lists.map((list) => list.map(({ title }) => title))).toEqual([
          [],
          ['Call Ada'],
        ]);
      }),
    ));

  it('clears every done to-do through MCP alone', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        const milk = yield* client.add_todo({ title: 'Buy milk' });
        yield* client.add_todo({ title: 'Call Ada' });
        yield* client.set_done({ id: milk.id, done: true });
        expect(yield* tool('clear_done', {})).toEqual({ cleared: 1 });
        expect(yield* tool('list_todos', {})).toMatchObject({
          todos: [{ title: 'Call Ada' }],
        });
        expect('clear_done' in client).toBe(false);
      }),
    ));
});

describe('the todos Plugin definition', () => {
  it('offers five MCP tools, each saying whether it changes anything', () => {
    expect(
      TodosPlugin.tools.map(({ name, changes }) => [name, changes]),
    ).toEqual([
      ['list_todos', false],
      ['add_todo', true],
      ['set_done', true],
      ['remove_todo', true],
      ['clear_done', true],
    ]);
  });

  it('declares its one table', () => {
    expect(TodosPlugin.tables.map((table) => table.meta.logicalName)).toEqual([
      'todos',
    ]);
  });
});
