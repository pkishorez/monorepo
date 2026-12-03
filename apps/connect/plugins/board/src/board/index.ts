import { Array as Arr, Clock, Effect, PubSub, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError, type StdTableService } from '@kestack/std-toolkit/db';
import { type Card, CardNotFound, type Column, COLUMNS } from '../plugin.ts';
import { placeIn, rankAfter } from './rank.ts';
import { boardTable, SHELF } from './table.ts';

export { boardTable } from './table.ts';

type Table = StdTableService<'board'>;
type Stored = Entity<Card & { readonly shelf: string }>;

const AT_ONCE = 100;

const cardOf = ({ value }: Stored): Card => ({
  id: value.id,
  title: value.title,
  column: value.column,
  rank: value.rank,
  createdAt: value.createdAt,
  updatedAt: value.updatedAt,
});

export const inOrder = (cards: ReadonlyArray<Card>): ReadonlyArray<Card> =>
  [...cards].sort(
    (a, b) =>
      COLUMNS.indexOf(a.column) - COLUMNS.indexOf(b.column) ||
      a.rank - b.rank ||
      a.createdAt - b.createdAt,
  );

const everyCard = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* boardTable.cards.query(
      'primary',
      { pk: { shelf: SHELF }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return inOrder(found.filter(({ meta }) => meta._d !== true).map(cardOf));
});

const inColumn = (column: Column) =>
  Effect.map(everyCard, (cards) =>
    cards.filter((card) => card.column === column),
  );

const live = (id: string) =>
  Effect.flatMap(boardTable.cards.get({ shelf: SHELF, id }), (found) =>
    found === null || found.meta._d === true
      ? Effect.fail(new CardNotFound({ id }))
      : Effect.succeed(cardOf(found)),
  );

const place = (card: Card, column: Column, before: string | null) =>
  Effect.gen(function* () {
    if (before === card.id) return card;
    const writes = placeIn(yield* inColumn(column), card.id, before);
    if (writes.length === 0) return card;
    const at = yield* Clock.currentTimeMillis;
    const ops = yield* Effect.forEach(writes, ({ id, rank }) =>
      boardTable.cards.getAndUpdateOp(
        { shelf: SHELF, id },
        id === card.id ? { rank, column, updatedAt: at } : { rank },
      ),
    );
    yield* Effect.forEach(Arr.chunksOf(ops, AT_ONCE), (chunk) =>
      boardTable.transact(chunk),
    );
    return yield* live(card.id);
  });

export const openBoard = Effect.gen(function* () {
  const table = yield* Effect.context<Table>();
  const changed = yield* PubSub.unbounded<void>();
  const over = <A, E>(
    effect: Effect.Effect<A, E | DatabaseError, Table>,
  ): Effect.Effect<A, Exclude<E, DatabaseError>> =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as Effect.Effect<A, Exclude<E, DatabaseError>>;
  const told = <A, E>(effect: Effect.Effect<A, E | DatabaseError, Table>) =>
    Effect.tap(over(effect), () => PubSub.publish(changed, undefined));
  const list = over(everyCard);
  return {
    list,
    add: (title: string, column: Column) =>
      told(
        Effect.gen(function* () {
          const last = (yield* inColumn(column)).at(-1);
          const at = yield* Clock.currentTimeMillis;
          return cardOf(
            yield* boardTable.cards.insert({
              id: crypto.randomUUID(),
              shelf: SHELF,
              title: title.trim(),
              column,
              rank: rankAfter(last?.rank ?? null),
              createdAt: at,
              updatedAt: at,
            }),
          );
        }),
      ),
    move: (id: string, column: Column, before: string | null) =>
      Effect.gen(function* () {
        const card = yield* over(live(id));
        const moved = yield* over(place(card, column, before));
        if (moved !== card) yield* PubSub.publish(changed, undefined);
        return moved;
      }),
    rename: (id: string, title: string) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          const at = yield* Clock.currentTimeMillis;
          return cardOf(
            yield* boardTable.cards.getAndUpdate(
              { shelf: SHELF, id },
              { title: title.trim(), updatedAt: at },
            ),
          );
        }),
      ),
    remove: (id: string) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          yield* boardTable.cards.delete({ shelf: SHELF, id });
        }),
      ),
    watch: Stream.unwrap(
      Effect.map(PubSub.subscribe(changed), (subscription) =>
        Stream.concat(
          Stream.succeed(undefined),
          Stream.fromSubscription(subscription),
        ).pipe(Stream.mapEffect(() => list)),
      ),
    ),
  };
});
