import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Fiber, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { clientAt, mcpAt, serving } from '@kestack/connect-plugin/testing/node';
import { TodosApi } from '../../contract/index.ts';
import server from '../index.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'todos-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the todos Plugin Server on its address', () => {
  it('tells Connect it is starting, then ready', () =>
    live(
      Effect.gen(function* () {
        const { told } = yield* serving(server, dataFolder());
        expect(told).toEqual([
          { _tag: 'Line', text: 'Opening its to-dos', kind: 'success' },
          { _tag: 'Ready' },
        ]);
      }),
    ));

  it('answers its Plugin API', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, dataFolder());
        const todos = yield* clientAt(TodosApi, at);
        const milk = yield* todos.Add({ title: 'Buy milk' });
        expect(milk.title).toBe('Buy milk');
        expect((yield* todos.SetDone({ id: milk.id, done: true })).done).toBe(
          true,
        );
        yield* todos.Remove({ id: milk.id });
        const missing = yield* Effect.flip(todos.Remove({ id: milk.id }));
        expect(missing._tag).toBe('TodoNotFound');
      }),
    ));

  it('streams the list, an add through MCP included', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, dataFolder());
        const todos = yield* clientAt(TodosApi, at);
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(todos.Watch(), 2)),
        );
        yield* Effect.sleep('100 millis');
        const call = yield* Effect.promise(() => mcpAt(at));
        const added = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'add_todo',
            arguments: { title: '  Call Ada ' },
          }),
        );
        expect(added.isError ?? false).toBe(false);
        const lists = Array.from(yield* Fiber.join(seen));
        expect(lists.map((list) => list.map(({ title }) => title))).toEqual([
          [],
          ['Call Ada'],
        ]);
      }),
    ));

  it('offers its five tools over MCP, and they act on the same list', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, dataFolder());
        const call = yield* Effect.promise(() => mcpAt(at));
        const tools = yield* Effect.promise(() => call('tools/list', {}));
        expect(
          tools.tools.map(({ name }: { name: string }) => name).sort(),
        ).toEqual([
          'add_todo',
          'complete_todo',
          'list_todos',
          'remove_todo',
          'reopen_todo',
        ]);
        const todos = yield* clientAt(TodosApi, at);
        const milk = yield* todos.Add({ title: 'Buy milk' });
        yield* Effect.promise(() =>
          call('tools/call', {
            name: 'complete_todo',
            arguments: { id: milk.id },
          }),
        );
        const listed = yield* Effect.promise(() =>
          call('tools/call', { name: 'list_todos', arguments: {} }),
        );
        expect(listed.structuredContent.todos).toEqual([
          { ...milk, done: true },
        ]);
      }),
    ));

  it('keeps its to-dos in PLUGIN_DATA across a restart', async () => {
    const data = dataFolder();
    const milk = await live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, data);
        const todos = yield* clientAt(TodosApi, at);
        const added = yield* todos.Add({ title: 'Buy milk' });
        yield* todos
          .Add({ title: 'Gone soon' })
          .pipe(Effect.flatMap(({ id }) => todos.Remove({ id })));
        return yield* todos.SetDone({ id: added.id, done: true });
      }),
    );
    const after = await live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, data);
        const todos = yield* clientAt(TodosApi, at);
        return yield* Stream.runHead(todos.Watch());
      }),
    );
    expect(after).toMatchObject({ _tag: 'Some', value: [milk] });
  });
});
