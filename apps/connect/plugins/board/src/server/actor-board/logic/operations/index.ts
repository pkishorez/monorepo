import { Array as Arr, Effect, Stream } from 'effect';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import { CardNotFound } from '../../../../contract/index.ts';
import { boardTable } from '../../../db/index.ts';
import {
  type BoardShape,
  cardOf,
  inColumn,
  listedOf,
  SHELF,
} from '../shared/index.ts';
import { placeIn, rankAfter } from './rank.ts';

type Held = InstanceOf<typeof BoardShape>;

type Asker = Parameters<
  NonNullable<OperationsOf<typeof BoardShape>['list']>
>[0];

const AT_ONCE = 100;

const isRead = (held: Held) => held.state._tag !== 'Opening';

const cardsIn = ({ state, model }: Held) =>
  state._tag === 'Failed'
    ? Effect.die(new Error(`The board could not be read: ${state.why}`))
    : Effect.succeed(model.cards);

const opened = (self: Asker) => Effect.flatMap(self.until(isRead), cardsIn);

const held = (self: Asker, id: string) =>
  Effect.flatMap(opened(self), (cards) => {
    const card = cards.find((each) => each.id === id);
    return card === undefined
      ? Effect.fail(new CardNotFound({ id }))
      : Effect.succeed(card);
  });

export const operations = {
  watch: (self) =>
    self.changes.pipe(
      Stream.filter(isRead),
      Stream.mapEffect(cardsIn),
      Stream.changesWith((a, b) => a === b),
    ),
  list: (self) =>
    Effect.map(opened(self), (cards) => ({ cards: cards.map(listedOf) })),
  add: (self, { title, column }) =>
    Effect.gen(function* () {
      const last = inColumn(yield* opened(self), column).at(-1);
      const at = yield* self.now;
      const card = cardOf(
        yield* Effect.orDie(
          boardTable.cards.insert({
            id: crypto.randomUUID(),
            shelf: SHELF,
            title: title.trim(),
            column,
            rank: rankAfter(last?.rank ?? null),
            createdAt: at,
            updatedAt: at,
          }),
        ),
      );
      yield* self.send({ _tag: 'Added', card });
      return card;
    }),
  move: (self, { id, column, before }) =>
    Effect.gen(function* () {
      const card = yield* held(self, id);
      if (before === card.id) return card;
      const ranks = placeIn(
        inColumn(yield* opened(self), column),
        card.id,
        before,
      );
      if (ranks.length === 0) return card;
      const at = yield* self.now;
      yield* Effect.orDie(
        Effect.gen(function* () {
          const ops = yield* Effect.forEach(ranks, (write) =>
            boardTable.cards.getAndUpdateOp(
              { shelf: SHELF, id: write.id },
              write.id === card.id
                ? { rank: write.rank, column, updatedAt: at }
                : { rank: write.rank },
            ),
          );
          yield* Effect.forEach(Arr.chunksOf(ops, AT_ONCE), (chunk) =>
            boardTable.transact(chunk),
          );
        }),
      );
      yield* self.send({ _tag: 'Moved', id, column, updatedAt: at, ranks });
      const rank = ranks.find((write) => write.id === id)?.rank ?? card.rank;
      return { ...card, column, rank, updatedAt: at };
    }),
  rename: (self, { id, title }) =>
    Effect.gen(function* () {
      yield* held(self, id);
      const at = yield* self.now;
      const card = cardOf(
        yield* Effect.orDie(
          boardTable.cards.getAndUpdate(
            { shelf: SHELF, id },
            { title: title.trim(), updatedAt: at },
          ),
        ),
      );
      yield* self.send({ _tag: 'Renamed', card });
      return card;
    }),
  remove: (self, { id }) =>
    Effect.gen(function* () {
      yield* held(self, id);
      yield* Effect.orDie(boardTable.cards.delete({ shelf: SHELF, id }));
      yield* self.send({ _tag: 'Removed', id });
    }),
} satisfies OperationsOf<typeof BoardShape>;
