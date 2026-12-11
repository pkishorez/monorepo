import { Deferred, Effect, Fiber, Layer, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Broadcaster, type Entity } from '../../../core/index.js';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import {
  contractLayer,
  type StdTableService,
} from '../shared/table-contract/index.js';
import { StdTable } from '../table/index.js';
import { makeDeterministicContract } from './deterministic-contract.js';

/*
 * A write that committed is always broadcast: interrupting `put` or
 * `transact` once the database has the write does not keep other
 * listeners from hearing it.
 */

const table = StdTable.define('write-then-broadcast')
  .primary('pk', 'sk')
  .build();
const Item = EntityESchema.make('Item', 'itemId', {
  label: Schema.String,
}).build();
const items = StdTable.make(table, {
  items: table.entity(Item).primary().build(),
});
const {
  entities: { items: item },
} = items;

const foreign = (itemId: string, u: string): Entity<unknown> => ({
  value: { itemId, label: itemId },
  meta: { _e: 'Item', _v: Item.latestVersion, _u: u, _d: false },
});

/** A database that commits each write, then answers only once let go. */
const slowToAnswer = () => {
  const inner = makeDeterministicContract(table.logicalName);
  const committed = Deferred.makeUnsafe<void>();
  const answer = Deferred.makeUnsafe<void>();
  const afterCommit = Effect.andThen(
    Deferred.succeed(committed, undefined),
    Deferred.await(answer),
  );
  const contract = {
    ...inner.contract,
    writeItem: (put: Parameters<typeof inner.contract.writeItem>[0]) =>
      Effect.andThen(inner.contract.writeItem(put), afterCommit),
    transactWriteItems: (
      items: Parameters<typeof inner.contract.transactWriteItems>[0],
    ) => Effect.andThen(inner.contract.transactWriteItems(items), afterCommit),
  };
  const broadcasts: Array<Entity<object>> = [];
  const layer = Layer.merge(
    contractLayer(table.logicalName, contract),
    Layer.succeed(Broadcaster, {
      broadcast: (entities) => broadcasts.push(...entities),
      changes: Stream.empty,
    }),
  );
  return { layer, committed, answer, broadcasts, items: inner.items };
};

describe('write then broadcast', () => {
  type Write = (
    entity: Entity<unknown>,
  ) => Effect.Effect<
    unknown,
    unknown,
    StdTableService<typeof table.logicalName>
  >;
  it.each<readonly [string, Write]>([
    ['put one', (entity) => item.put(entity)],
    ['put many', (entity) => item.put([entity])],
    [
      'transact',
      (entity) =>
        Effect.flatMap(item.tx.put(entity), (op) => items.transact([op])),
    ],
  ])(
    '%s broadcasts what it wrote though interrupted after the commit',
    (_, write) =>
      Effect.runPromise(
        Effect.gen(function* () {
          const db = slowToAnswer();
          const fiber = yield* write(foreign('i1', '01')).pipe(
            Effect.provide(db.layer),
            Effect.forkChild,
          );
          yield* Deferred.await(db.committed);
          expect(db.items.size).toBe(1);
          const interrupted = yield* Fiber.interrupt(fiber).pipe(
            Effect.forkChild,
          );
          // The interruption arrives while the database has yet to answer.
          yield* Effect.sleep('10 millis');
          yield* Deferred.succeed(db.answer, undefined);
          yield* Fiber.join(interrupted);
          expect(db.broadcasts.map(({ value }) => value)).toEqual([
            { itemId: 'i1', label: 'i1' },
          ]);
        }),
      ),
  );
});
