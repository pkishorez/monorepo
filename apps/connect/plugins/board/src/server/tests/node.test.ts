import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { clientAt, mcpAt, serving } from '@kestack/connect-plugin/testing/node';
import { BoardApi } from '../../contract/index.ts';
import server from '../index.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'board-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the board Plugin Server on its address', () => {
  it('tells Connect it is opening its board, then ready', () =>
    live(
      Effect.gen(function* () {
        const { told } = yield* serving(server, dataFolder());
        expect(told).toEqual([
          { _tag: 'Line', text: 'Opening its board', kind: 'success' },
          { _tag: 'Ready' },
        ]);
      }),
    ));

  it('answers its MCP tools on the same board as its API', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, dataFolder());
        const board = yield* clientAt(BoardApi, at);
        const call = yield* Effect.promise(() => mcpAt(at));
        const tools = yield* Effect.promise(() => call('tools/list', {}));
        expect(
          tools.tools.map(({ name }: { name: string }) => name).sort(),
        ).toEqual(['add_card', 'list_cards', 'move_card', 'remove_card']);
        const added = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'add_card',
            arguments: { title: '  Write it ', column: 'todo' },
          }),
        );
        const card = added.structuredContent;
        expect(card).toMatchObject({ title: 'Write it', column: 'todo' });
        const gone = yield* board.Add({ title: 'Gone', column: 'todo' });
        const moved = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'move_card',
            arguments: { id: card.id, column: 'done' },
          }),
        );
        expect(moved.structuredContent).toMatchObject({ column: 'done' });
        const removed = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'remove_card',
            arguments: { id: gone.id },
          }),
        );
        expect(removed.structuredContent).toEqual({ removed: gone.id });
        const listed = yield* Effect.promise(() =>
          call('tools/call', { name: 'list_cards', arguments: {} }),
        );
        expect(listed.structuredContent.cards).toEqual([
          {
            id: card.id,
            title: 'Write it',
            column: 'done',
            updatedAt: moved.structuredContent.updatedAt,
          },
        ]);
        const missing = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'remove_card',
            arguments: { id: gone.id },
          }),
        );
        expect(missing.isError).toBe(true);
      }),
    ));

  it('keeps its board in PLUGIN_DATA across a restart', async () => {
    const data = dataFolder();
    await live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, data);
        const board = yield* clientAt(BoardApi, at);
        const a = yield* board.Add({ title: 'A', column: 'todo' });
        const b = yield* board.Add({ title: 'B', column: 'todo' });
        yield* board.Move({ id: b.id, column: 'todo', before: a.id });
        yield* board.Rename({ id: a.id, title: 'A2' });
      }),
    );
    const after = await live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, data);
        const board = yield* clientAt(BoardApi, at);
        return yield* Stream.runHead(board.Watch());
      }),
    );
    expect(
      after._tag === 'Some' && after.value.map(({ title }) => title),
    ).toEqual(['B', 'A2']);
  });
});
