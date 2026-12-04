import {
  Context,
  Deferred,
  Effect,
  Fiber,
  Layer,
  type Scope,
  Stream,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { type MemoryBinding, Memory } from '@kestack/std-toolkit/db/memory';
import { StdTableService } from '@kestack/std-toolkit/db';
import { boardTable } from '../../db/index.ts';
import { Board } from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

type Table = Context.Context<StdTableService<'board'>>;

const slowToRead = (table: Table, opened: Deferred.Deferred<void>): Table =>
  Context.makeUnsafe(
    new Map(
      [...table.mapUnsafe].map(([key, service]) => [
        key,
        {
          ...service,
          contract: {
            ...service.contract,
            queryItems: (...asked: Array<unknown>) =>
              Effect.andThen(
                Deferred.await(opened),
                service.contract.queryItems(...asked),
              ),
          },
        },
      ]),
    ),
  );

const started = (
  memory: MemoryBinding<'board'>,
  opened?: Deferred.Deferred<void>,
) =>
  Effect.gen(function* () {
    const table = yield* Layer.build(memory.layer);
    return yield* Runtime.scoped(Board, {
      layer: Layer.succeedContext(
        opened === undefined ? table : slowToRead(table, opened),
      ),
    });
  });

const unreadable = Layer.effect(
  StdTableService(boardTable.logicalName),
  Effect.map(StdTableService(boardTable.logicalName), (table) => {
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
).pipe(Layer.provide(Memory.bind(boardTable).layer));

const titlesOf = (cards: ReadonlyArray<{ column: string; title: string }>) =>
  cards.map((card) => `${card.column}:${card.title}`);

describe('the Board', () => {
  it('is Opening until it has read the table, and answers once Open', () =>
    live(
      Effect.gen(function* () {
        const opened = yield* Deferred.make<void>();
        const board = yield* started(Memory.bind(boardTable), opened);
        const asked = yield* Effect.forkChild(
          board.root.operations.add({ title: 'Plan', column: 'todo' }),
        );
        yield* Effect.sleep('10 millis');
        expect(board.root._tag).toBe('Opening');
        expect(asked.pollUnsafe()).toBeUndefined();
        yield* Deferred.succeed(opened, undefined);
        const card = yield* Fiber.join(asked);
        expect(board.root._tag).toBe('Open');
        expect(board.root.model.cards).toEqual([card]);
      }),
    ));

  it('reads back from the table what it held before a restart', () =>
    live(
      Effect.gen(function* () {
        const memory = Memory.bind(boardTable);
        yield* Effect.scoped(
          Effect.gen(function* () {
            const before = (yield* started(memory)).root.operations;
            const a = yield* before.add({ title: 'A', column: 'todo' });
            const b = yield* before.add({ title: 'B', column: 'todo' });
            yield* before.move({ id: b.id, column: 'todo', before: a.id });
            yield* before.rename({ id: a.id, title: 'A2' });
            const gone = yield* before.add({ title: 'Gone', column: 'done' });
            yield* before.remove({ id: gone.id });
          }),
        );
        const after = (yield* started(memory)).root.operations;
        const { cards } = yield* after.list();
        expect(titlesOf(cards)).toEqual(['todo:B', 'todo:A2']);
      }),
    ));

  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    live(
      Effect.gen(function* () {
        const runtime = yield* Runtime.scoped(Board, { layer: unreadable });
        const asked = yield* Effect.exit(runtime.root.operations.list());
        expect(runtime.root._tag).toBe('Failed');
        expect(String(asked)).toContain('The board could not be read');
      }),
    ));

  it('shows each watcher the board once Open, then after each change', () =>
    live(
      Effect.gen(function* () {
        const board = (yield* started(Memory.bind(boardTable))).root.operations;
        const seen = yield* board
          .watch()
          .pipe(Stream.take(3), Stream.runCollect, Effect.forkChild);
        yield* Effect.sleep('10 millis');
        const a = yield* board.add({ title: 'A', column: 'todo' });
        yield* board.move({ id: a.id, column: 'done', before: null });
        const lists = yield* Fiber.join(seen);
        expect(lists.map(titlesOf)).toEqual([[], ['todo:A'], ['done:A']]);
      }),
    ));
});
