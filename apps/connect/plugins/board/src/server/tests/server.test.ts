import { Effect, Fiber, Layer, Schema, type Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { inTab } from '@kestack/connect-plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { BoardApi, type Card, Title } from '../../contract/index.ts';
import server from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const board = Effect.gen(function* () {
  const protocol = yield* inTab(server, {
    database: 'board-test',
    table: (source) => Memory.bind(source).layer,
  });
  const context = yield* Layer.build(protocol);
  return yield* RpcClient.make(BoardApi).pipe(Effect.provideContext(context));
});

const columnsOf = (cards: ReadonlyArray<Card>) => ({
  todo: cards
    .filter((card) => card.column === 'todo')
    .map((card) => card.title),
  doing: cards
    .filter((card) => card.column === 'doing')
    .map((card) => card.title),
  done: cards
    .filter((card) => card.column === 'done')
    .map((card) => card.title),
});

const titlesOf = (cards: ReadonlyArray<Card>) =>
  cards.map((card) => `${card.column}:${card.title}`);

describe('the board Plugin Server', () => {
  it('adds, moves, renames and removes a card', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const made = yield* api.Add({
          title: 'Write the README',
          column: 'todo',
        });
        expect(made).toMatchObject({
          title: 'Write the README',
          column: 'todo',
        });
        const moved = yield* api.Move({
          id: made.id,
          column: 'doing',
          before: null,
        });
        expect(moved).toMatchObject({ id: made.id, column: 'doing' });
        const renamed = yield* api.Rename({
          id: made.id,
          title: 'Write the docs',
        });
        expect(renamed).toMatchObject({
          title: 'Write the docs',
          column: 'doing',
        });
        yield* api.Remove({ id: made.id });
        const cards = yield* api.Watch().pipe(Stream.runHead);
        expect(cards._tag === 'Some' && cards.value).toEqual([]);
      }),
    ));

  it('trims a title as it arrives, and refuses one that is empty or too long', () =>
    live(
      Effect.gen(function* () {
        expect(Schema.decodeUnknownSync(Title)('  Plan ')).toBe('Plan');
        expect(() => Schema.decodeUnknownSync(Title)('   ')).toThrow();
        const api = yield* board;
        const made = yield* api.Add({ title: 'Plan', column: 'todo' });
        const empty = yield* Effect.exit(
          api.Add({ title: '', column: 'todo' }),
        );
        expect(empty._tag).toBe('Failure');
        const long = yield* Effect.exit(
          api.Rename({ id: made.id, title: 'x'.repeat(201) }),
        );
        expect(long._tag).toBe('Failure');
      }),
    ));

  it('adds each card at the end of its column, and lists column by column', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        yield* api.Add({ title: 'Ship', column: 'done' });
        yield* api.Add({ title: 'A', column: 'todo' });
        yield* api.Add({ title: 'Build', column: 'doing' });
        yield* api.Add({ title: 'B', column: 'todo' });
        const cards = yield* api.Watch().pipe(Stream.runHead);
        expect(cards._tag === 'Some' && titlesOf(cards.value)).toEqual([
          'todo:A',
          'todo:B',
          'doing:Build',
          'done:Ship',
        ]);
      }),
    ));

  it('keeps the order through moves within a column and across columns', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const a = yield* api.Add({ title: 'A', column: 'todo' });
        const b = yield* api.Add({ title: 'B', column: 'todo' });
        const c = yield* api.Add({ title: 'C', column: 'todo' });
        const d = yield* api.Add({ title: 'D', column: 'doing' });
        yield* api.Move({ id: c.id, column: 'todo', before: a.id });
        yield* api.Move({ id: a.id, column: 'todo', before: null });
        yield* api.Move({ id: b.id, column: 'doing', before: d.id });
        yield* api.Move({ id: d.id, column: 'done', before: null });
        yield* api.Move({ id: c.id, column: 'done', before: d.id });
        yield* api.Move({ id: a.id, column: 'doing', before: null });
        const cards = yield* api.Watch().pipe(Stream.runHead);
        expect(cards._tag === 'Some' && columnsOf(cards.value)).toEqual({
          todo: [],
          doing: ['B', 'A'],
          done: ['C', 'D'],
        });
      }),
    ));

  it('keeps the order when many cards go into the same gap, renumbering the column', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const first = yield* api.Add({ title: 'first', column: 'todo' });
        const last = yield* api.Add({ title: 'last', column: 'todo' });
        let below = last;
        const titles: Array<string> = [];
        for (let index = 0; index < 30; index += 1) {
          const card = yield* api.Add({ title: `n${index}`, column: 'doing' });
          below = yield* api.Move({
            id: card.id,
            column: 'todo',
            before: below.id,
          });
          titles.unshift(`n${index}`);
        }
        const cards = yield* api.Watch().pipe(Stream.runHead);
        const todo = cards._tag === 'Some' ? cards.value : [];
        expect(columnsOf(todo).todo).toEqual(['first', ...titles, 'last']);
        expect(todo.at(0)?.id).toBe(first.id);
      }),
    ));

  it('moves a card to the end of the column when the card named is in another column', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const a = yield* api.Add({ title: 'A', column: 'todo' });
        yield* api.Add({ title: 'B', column: 'doing' });
        const c = yield* api.Add({ title: 'C', column: 'done' });
        const moved = yield* api.Move({
          id: a.id,
          column: 'doing',
          before: c.id,
        });
        expect(moved.column).toBe('doing');
        const cards = yield* api.Watch().pipe(Stream.runHead);
        expect(cards._tag === 'Some' && columnsOf(cards.value)).toEqual({
          todo: [],
          doing: ['B', 'A'],
          done: ['C'],
        });
      }),
    ));

  it('leaves a card where it is when it is moved onto itself', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const a = yield* api.Add({ title: 'A', column: 'todo' });
        yield* api.Add({ title: 'B', column: 'todo' });
        const same = yield* api.Move({
          id: a.id,
          column: 'todo',
          before: a.id,
        });
        expect(same).toEqual(a);
        const elsewhere = yield* api.Move({
          id: a.id,
          column: 'done',
          before: a.id,
        });
        expect(elsewhere).toEqual(a);
        const cards = yield* api.Watch().pipe(Stream.runHead);
        expect(cards._tag === 'Some' && titlesOf(cards.value)).toEqual([
          'todo:A',
          'todo:B',
        ]);
      }),
    ));

  it('fails with CardNotFound for a card it does not have', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const made = yield* api.Add({ title: 'Gone soon', column: 'todo' });
        yield* api.Remove({ id: made.id });
        const failures = yield* Effect.all([
          Effect.flip(api.Remove({ id: made.id })),
          Effect.flip(api.Rename({ id: made.id, title: 'Back' })),
          Effect.flip(api.Move({ id: made.id, column: 'done', before: null })),
          Effect.flip(api.Move({ id: 'nobody', column: 'done', before: null })),
        ]);
        expect(failures.map((failure) => failure._tag)).toEqual([
          'CardNotFound',
          'CardNotFound',
          'CardNotFound',
          'CardNotFound',
        ]);
        expect(failures.at(-1)).toMatchObject({ id: 'nobody' });
      }),
    ));

  it('tells every watcher of each change', () =>
    live(
      Effect.gen(function* () {
        const api = yield* board;
        const seen = yield* api
          .Watch()
          .pipe(Stream.take(6), Stream.runCollect, Effect.forkScoped);
        yield* Effect.sleep('10 millis');
        const a = yield* api.Add({ title: 'A', column: 'todo' });
        const b = yield* api.Add({ title: 'B', column: 'todo' });
        yield* api.Move({ id: b.id, column: 'todo', before: a.id });
        yield* api.Rename({ id: a.id, title: 'A2' });
        yield* api.Remove({ id: b.id });
        const lists = yield* Fiber.join(seen);
        expect(lists.map(titlesOf)).toEqual([
          [],
          ['todo:A'],
          ['todo:A', 'todo:B'],
          ['todo:B', 'todo:A'],
          ['todo:B', 'todo:A2'],
          ['todo:A2'],
        ]);
      }),
    ));
});
