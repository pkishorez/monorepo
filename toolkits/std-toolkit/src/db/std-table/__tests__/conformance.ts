import {
  DateTime,
  Duration,
  Effect,
  Equal,
  Fiber,
  Layer,
  Option,
  Schema,
  Stream,
} from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Broadcaster,
  defaultBroadcaster,
  Ulid,
  type Entity,
} from '../../../core/index.js';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { ESchema } from '../../../eschema/eschema/index.js';
import { encodeCompositeKey } from '../shared/entity/key/index.js';
import { StdTable } from '../table/index.js';
import { StdTableService } from '../shared/table-contract/index.js';
import { SnapshotEntities } from '../shared/definition/index.js';
import { TableSnapshot } from '../../../snapshot/index.js';
import {
  checkTableSnapshot,
  readStoredSnapshot,
} from '../shared/table-snapshot/index.js';

const definition = StdTable.define('portable-conformance')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const itemSchema = EntityESchema.make('Item', 'itemId', {
  category: Schema.String,
  label: Schema.String,
  value: Schema.Finite,
}).build();

const itemDefinition = definition
  .entity(itemSchema)
  .primary({ pk: ['category'] })
  .index('LSI1', 'byValue', { sk: ['label'] })
  .index('GSI1', 'byLabel', { pk: ['category'], sk: ['label'] })
  .build();

const otherItemSchema = EntityESchema.make('OtherItem', 'itemId', {
  category: Schema.String,
  label: Schema.String,
}).build();

const otherItemDefinition = definition
  .entity(otherItemSchema)
  .primary({ pk: ['category'] })
  .build();

const compoundItemSchema = EntityESchema.make('CompoundItem', 'itemId', {
  category: Schema.String,
  segment: Schema.String,
  label: Schema.NullOr(Schema.String),
}).build();

const compoundItemDefinition = definition
  .entity(compoundItemSchema)
  .primary({ pk: ['category'] })
  .index('GSI1', 'bySegment', {
    pk: ['category'],
    sk: ['segment', 'label'],
  })
  .build();

const configSchema = ESchema.make('Config', {
  theme: Schema.String,
  count: Schema.Finite,
}).build();

const configDefinition = definition
  .singleEntity(configSchema)
  .default({ theme: 'light', count: 0 });

const migratedSchema = EntityESchema.make('MigratedItem', 'itemId', {
  category: Schema.String,
  label: Schema.String,
})
  .evolve('v2', { note: Schema.String }, (previous) => ({
    ...previous,
    note: 'migrated',
  }))
  .build();

const migratedItemDefinition = definition
  .entity(migratedSchema)
  .primary({ pk: ['category'] })
  .build();

const docSchema = EntityESchema.make('Doc', 'docId', {
  board: Schema.Struct({ id: Schema.String }),
  rank: Schema.Finite,
  dueAt: Schema.DateFromString,
  owner: Schema.Union([
    Schema.Struct({ kind: Schema.Literal('user'), userId: Schema.String }),
    Schema.Struct({
      kind: Schema.Literal('team'),
      teamId: Schema.String,
      seat: Schema.Finite,
    }),
  ]),
}).build();

const docDefinition = definition
  .entity(docSchema)
  .primary({ pk: ['board.id'] })
  .index('LSI1', 'byRank', { sk: ['rank'] })
  .index('GSI1', 'byTeamSeat', { pk: ['owner.teamId'], sk: ['owner.seat'] })
  .build();

// Every kind of conversion at once, nested through structs, unions, arrays,
// records, and another ESchema. v1 had no `rank`; its migration reads a Date.
const windowSchema = ESchema.make('Window', {
  from: Schema.DateFromString,
  to: Schema.NullOr(Schema.DateFromString),
}).build();

const richSchema = EntityESchema.make('Rich', 'richId', {
  category: Schema.String,
  createdAt: Schema.DateFromString,
  size: Schema.BigIntFromString,
  closedAt: Schema.OptionFromNullOr(Schema.DateTimeUtcFromString),
  timeout: Schema.DurationFromMillis,
  window: windowSchema.schema,
  history: Schema.Array(
    Schema.Struct({ at: Schema.DateFromString, note: Schema.String }),
  ),
  byDay: Schema.Record(Schema.String, Schema.DateFromString),
  event: Schema.Union([
    Schema.Struct({ kind: Schema.Literal('due'), at: Schema.DateFromString }),
    Schema.Struct({ kind: Schema.Literal('none') }),
  ]),
})
  .evolve('v2', { rank: Schema.Finite }, (v1) => ({
    ...v1,
    rank: v1.createdAt.getUTCFullYear(),
  }))
  .build();

const richDefinition = definition
  .entity(richSchema)
  .primary({ pk: ['category'] })
  .index('GSI1', 'byEventKind', { pk: ['event.kind'], sk: ['rank'] })
  .build();

const richValue = (richId: string, rank: number): typeof richSchema.Type => ({
  richId,
  category: 'rich',
  createdAt: new Date('2026-01-02T03:04:05.006Z'),
  size: 12345678901234567890n,
  closedAt: Option.some(DateTime.makeUnsafe('2026-02-01T00:00:00.000Z')),
  timeout: Duration.seconds(90),
  window: { from: new Date('2026-03-01T00:00:00.000Z'), to: null },
  history: [
    { at: new Date('2026-01-03T00:00:00.000Z'), note: 'opened' },
    { at: new Date('2026-01-04T00:00:00.000Z'), note: 'moved' },
  ],
  byDay: { monday: new Date('2026-01-05T00:00:00.000Z') },
  event: { kind: 'due', at: new Date('2026-04-01T00:00:00.000Z') },
  rank,
});

export const conformanceTable = StdTable.make(definition, {
  item: itemDefinition,
  otherItem: otherItemDefinition,
  compoundItem: compoundItemDefinition,
  config: configDefinition,
  migratedItem: migratedItemDefinition,
  doc: docDefinition,
  rich: richDefinition,
});

const { item, otherItem, compoundItem, config, migratedItem, doc, rich } =
  conformanceTable.entities;

export interface PortableConformanceAdapter {
  readonly name: string;
  readonly makeLayer: () => Layer.Layer<
    StdTableService<typeof conformanceTable.meta.logicalName>,
    unknown
  >;
}

export const runConformanceSuite = (
  adapter: PortableConformanceAdapter,
): void => {
  let ulidSequence = 0;
  const deterministicUlid = () => String(++ulidSequence).padStart(26, '0');
  const run = <A, E>(
    effect: Effect.Effect<
      A,
      E,
      StdTableService<typeof conformanceTable.meta.logicalName>
    >,
  ) =>
    Effect.runPromise(
      effect.pipe(
        Effect.provide(adapter.makeLayer()),
        Effect.provideService(Ulid, deterministicUlid),
      ),
    );

  const required = <T>(value: T | null): T => {
    expect(value).not.toBeNull();
    return value as T;
  };

  describe(`portable conformance: ${adapter.name}`, () => {
    it('inserts, reads, updates, tombstones, restores, and hard deletes', async () => {
      await run(
        Effect.gen(function* () {
          const inserted = yield* item.insert({
            itemId: 'one',
            category: 'a',
            label: 'one',
            value: 1,
          });
          expect(inserted.meta._d).toBe(false);
          expect(
            yield* item.get({ itemId: 'missing', category: 'a' }),
          ).toBeNull();
          const duplicate = yield* item
            .insert({
              itemId: 'one',
              category: 'a',
              label: 'one',
              value: 1,
            })
            .pipe(Effect.result);
          expect(duplicate._tag).toBe('Failure');
          if (duplicate._tag === 'Failure')
            expect(duplicate.failure.reason._tag).toBe('ItemAlreadyExists');
          expect(
            (yield* item.get({ itemId: 'one', category: 'a' }))?.value.value,
          ).toBe(1);

          const updated = yield* item.getAndUpdate(
            { itemId: 'one', category: 'a' },
            ({ value }) => ({ value: value + 1 }),
          );
          expect(updated.value.value).toBe(2);

          const deleted = yield* item.delete({ itemId: 'one', category: 'a' });
          expect(deleted.meta._d).toBe(true);
          expect(
            (yield* item.get({ itemId: 'one', category: 'a' }))?.meta._d,
          ).toBe(true);
          expect(
            yield* item.get(
              { itemId: 'one', category: 'a' },
              { excludeDeleted: true },
            ),
          ).toBeNull();

          expect(
            (yield* item.restore({ itemId: 'one', category: 'a' })).meta._d,
          ).toBe(false);
          yield* item.danger.hardDelete(
            { itemId: 'one', category: 'a' },
            'I KNOW WHAT I AM DOING',
          );
          expect(yield* item.get({ itemId: 'one', category: 'a' })).toBeNull();
        }),
      );
    });

    it('preserves metadata, skips no-op writes, and rejects primary key changes', async () => {
      const broadcasts: Entity<object>[] = [];
      const broadcaster = Layer.succeed(Broadcaster, {
        broadcast: (entities) => broadcasts.push(...entities),
        changes: Stream.empty,
      });
      await Effect.runPromise(
        Effect.gen(function* () {
          const inserted = yield* item.insert({
            itemId: 'stable',
            category: 'a',
            label: 'stable',
            value: 1,
          });
          expect(inserted.meta).toMatchObject({
            _e: 'Item',
            _d: false,
          });
          expect(inserted.meta).toHaveProperty('_v', 'v1');
          expect(inserted.meta._u).not.toBe('');

          const beforeRefusal = broadcasts.length;
          const refused = yield* item
            .getAndUpdate(
              { itemId: 'stable', category: 'a' },
              { value: 2 },
              { check: () => false },
            )
            .pipe(Effect.result);
          expect(refused).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { _tag: 'CheckRefused' } },
          });
          expect(broadcasts).toHaveLength(beforeRefusal);

          const missing = yield* item
            .getAndUpdate({ itemId: 'missing', category: 'a' }, { value: 2 })
            .pipe(Effect.result);
          expect(missing).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { _tag: 'NoItemToUpdate' } },
          });

          for (const update of [{ itemId: 'moved' }, { category: 'moved' }]) {
            const changedKey = yield* item
              .getAndUpdate({ itemId: 'stable', category: 'a' }, update)
              .pipe(Effect.result);
            expect(changedKey).toMatchObject({
              _tag: 'Failure',
              failure: {
                reason: { _tag: 'PrimaryKeyUpdateNotSupported' },
              },
            });
          }

          const liveRestore = yield* item.restore({
            itemId: 'stable',
            category: 'a',
          });
          expect(liveRestore.value).toEqual(inserted.value);
          expect(liveRestore.meta._d).toBe(false);
          expect(liveRestore.meta._u).not.toBe(inserted.meta._u);
          expect(broadcasts).toHaveLength(beforeRefusal + 1);
        }).pipe(
          Effect.provide(Layer.merge(adapter.makeLayer(), broadcaster)),
          Effect.provideService(Ulid, deterministicUlid),
        ),
      );
    });

    it('rejects a conditioned write when the row vanishes after the read', async () => {
      await run(
        Effect.gen(function* () {
          const key = { itemId: 'ghost', category: 'a' };
          yield* item.insert({ ...key, label: 'ghost', value: 1 });
          const op = yield* item.tx.update(key, { value: 2 });
          yield* item.danger.hardDelete(key, 'I KNOW WHAT I AM DOING');

          const result = yield* conformanceTable
            .transact([op])
            .pipe(Effect.result);

          expect(result._tag).toBe('Failure');
          expect(yield* item.get(key)).toBeNull();
        }),
      );
    });

    it('commits transaction ops atomically and broadcasts after success', async () => {
      const broadcasts: Entity<object>[] = [];
      const broadcaster = Layer.succeed(Broadcaster, {
        broadcast: (entities) => broadcasts.push(...entities),
        changes: Stream.empty,
      });
      await Effect.runPromise(
        Effect.gen(function* () {
          const first = yield* item.tx.insert({
            itemId: 'one',
            category: 'a',
            label: 'one',
            value: 1,
          });
          const second = yield* item.tx.insert({
            itemId: 'two',
            category: 'a',
            label: 'two',
            value: 2,
          });
          const written = yield* conformanceTable.transact([first, second]);
          expect(written).toHaveLength(2);
        }).pipe(
          Effect.provide(Layer.merge(adapter.makeLayer(), broadcaster)),
          Effect.provideService(Ulid, deterministicUlid),
        ),
      );
      expect(broadcasts).toHaveLength(2);
    });

    it('rejects duplicate, oversized, and condition-failing transactions before partial writes', async () => {
      const broadcasts: Entity<object>[] = [];
      const broadcaster = Layer.succeed(Broadcaster, {
        broadcast: (entities) => broadcasts.push(...entities),
        changes: Stream.empty,
      });

      await Effect.runPromise(
        Effect.gen(function* () {
          yield* item.insert({
            itemId: 'existing',
            category: 'a',
            label: 'existing',
            value: 1,
          });
          broadcasts.length = 0;

          const duplicate = yield* item.tx.insert({
            itemId: 'duplicate',
            category: 'a',
            label: 'duplicate',
            value: 1,
          });
          const duplicateResult = yield* conformanceTable
            .transact([duplicate, duplicate])
            .pipe(Effect.result);
          expect(duplicateResult._tag).toBe('Failure');
          if (duplicateResult._tag === 'Failure') {
            expect(duplicateResult.failure.reason._tag).toBe(
              'DuplicateTransactionTarget',
            );
          }

          const oversized = yield* conformanceTable
            .transact(Array.from({ length: 101 }, () => duplicate))
            .pipe(Effect.result);
          expect(oversized._tag).toBe('Failure');
          if (oversized._tag === 'Failure') {
            expect(oversized.failure.reason._tag).toBe('TransactionTooLarge');
          }

          const fresh = yield* item.tx.insert({
            itemId: 'fresh',
            category: 'a',
            label: 'fresh',
            value: 1,
          });
          const conflicts = yield* item.tx.insert({
            itemId: 'existing',
            category: 'a',
            label: 'existing',
            value: 2,
          });
          const failed = yield* conformanceTable
            .transact([fresh, conflicts])
            .pipe(Effect.result);
          expect(failed._tag).toBe('Failure');
          expect(
            yield* item.get({ itemId: 'fresh', category: 'a' }),
          ).toBeNull();
          expect(broadcasts).toHaveLength(0);
        }).pipe(
          Effect.provide(Layer.merge(adapter.makeLayer(), broadcaster)),
          Effect.provideService(Ulid, deterministicUlid),
        ),
      );
    });

    it('handles empty, stale, last-write-wins, mixed, and foreign transactions', async () => {
      const broadcasts: Entity<object>[] = [];
      const broadcaster = Layer.succeed(Broadcaster, {
        broadcast: (entities) => broadcasts.push(...entities),
        changes: Stream.empty,
      });
      await Effect.runPromise(
        Effect.gen(function* () {
          expect(yield* conformanceTable.transact([])).toEqual([]);
          expect(broadcasts).toEqual([]);

          yield* item.insert({
            itemId: 'stale',
            category: 'a',
            label: 'stale',
            value: 1,
          });
          // An op built before a concurrent write still commits: it reads at
          // commit time, so the interval before `transact` cannot make it stale.
          const held = yield* item.tx.update(
            { itemId: 'stale', category: 'a' },
            (current) => ({ value: current.value + 1 }),
          );
          yield* item.getAndUpdate(
            { itemId: 'stale', category: 'a' },
            { value: 3 },
          );
          const fresh = yield* item.tx.insert({
            itemId: 'fresh',
            category: 'a',
            label: 'fresh',
            value: 1,
          });
          yield* conformanceTable.transact([fresh, held]);
          expect(
            (yield* item.get({ itemId: 'stale', category: 'a' }))?.value.value,
          ).toBe(4);
          expect(
            yield* item.get({ itemId: 'fresh', category: 'a' }),
          ).not.toBeNull();

          // A refused entity invariant fails the batch before any submission.
          const refusedOp = yield* item.tx.update(
            { itemId: 'stale', category: 'a' },
            { value: 5 },
            { check: (current) => current.value === 99 },
          );
          const refusedBatch = yield* conformanceTable
            .transact([refusedOp])
            .pipe(Effect.result);
          expect(refusedBatch).toMatchObject({
            _tag: 'Failure',
            failure: {
              reason: {
                _tag: 'TransactFailed',
                operations: [{ status: 'refused' }],
              },
            },
          });
          expect(
            (yield* item.get({ itemId: 'stale', category: 'a' }))?.value.value,
          ).toBe(4);

          const lww = yield* item.tx.update(
            { itemId: 'stale', category: 'a' },
            { value: 6 },
            { lastWriteWins: true },
          );
          yield* item.getAndUpdate(
            { itemId: 'stale', category: 'a' },
            { value: 5 },
          );
          yield* conformanceTable.transact([lww]);
          expect(
            (yield* item.get({ itemId: 'stale', category: 'a' }))?.value.value,
          ).toBe(6);

          const deleteOp = yield* item.tx.delete({
            itemId: 'stale',
            category: 'a',
          });
          yield* conformanceTable.transact([deleteOp]);
          const tombstoned = yield* item.get({
            itemId: 'stale',
            category: 'a',
          });
          expect(tombstoned?.meta._d).toBe(true);

          // A redundant delete writes again: every op contributes one write,
          // so a batch stays atomic and its outcome report stays aligned.
          const redundant = yield* item.tx.delete({
            itemId: 'stale',
            category: 'a',
          });
          const beforeRedundant = broadcasts.length;
          yield* conformanceTable.transact([redundant]);
          const again = yield* item.get({ itemId: 'stale', category: 'a' });
          expect(again?.meta._d).toBe(true);
          expect(again?.meta._u).not.toBe(tombstoned?.meta._u);
          expect(broadcasts).toHaveLength(beforeRedundant + 1);

          const restoreOp = yield* item.tx.restore({
            itemId: 'stale',
            category: 'a',
          });
          yield* conformanceTable.transact([restoreOp]);
          expect(
            (yield* item.get({ itemId: 'stale', category: 'a' }))?.meta._d,
          ).toBe(false);

          const foreign = {
            tableName: 'portable-conformance-foreign',
            target: 'foreign',
            operationKind: 'insertOp',
            readsCurrent: false,
            apply: () => {
              throw new Error('Foreign operations must not be applied');
            },
          };
          const foreignResult = yield* conformanceTable
            .transact([foreign as never])
            .pipe(Effect.result);
          expect(foreignResult).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { _tag: 'ForeignTransactionItem' } },
          });
        }).pipe(
          Effect.provide(Layer.merge(adapter.makeLayer(), broadcaster)),
          Effect.provideService(Ulid, deterministicUlid),
        ),
      );
    });

    it('prepares a check op from a current value and rejects invalid values before transact', async () => {
      await run(
        Effect.gen(function* () {
          const guardKey = { itemId: 'checked', category: 'a' };
          yield* item.insert({
            ...guardKey,
            label: 'checked',
            value: 1,
          });

          let checks = 0;
          const check = yield* item.tx.check(guardKey, (current) => {
            checks++;
            return current.value === 1;
          });
          const write = yield* item.tx.insert({
            itemId: 'behind-check',
            category: 'a',
            label: 'behind-check',
            value: 1,
          });
          expect(yield* conformanceTable.transact([check, write])).toEqual([
            null,
            expect.objectContaining({ value: expect.anything() }),
          ]);
          expect(checks).toBe(1);

          const refused = yield* conformanceTable
            .transact([yield* item.tx.check(guardKey, () => false)])
            .pipe(Effect.result);
          expect(refused).toMatchObject({
            _tag: 'Failure',
            failure: {
              reason: {
                _tag: 'TransactFailed',
                operations: [{ status: 'refused', detail: 'CheckRefused' }],
              },
            },
          });

          const truthy = yield* conformanceTable
            .transact([yield* item.tx.check(guardKey, () => 1 as never)])
            .pipe(Effect.result);
          expect(truthy).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { operations: [{ status: 'refused' }] } },
          });

          const missing = yield* conformanceTable
            .transact([
              yield* item.tx.check(
                { itemId: 'missing-check', category: 'a' },
                () => true,
              ),
            ])
            .pipe(Effect.result);
          expect(missing).toMatchObject({
            _tag: 'Failure',
            failure: {
              reason: {
                _tag: 'TransactFailed',
                operations: [{ status: 'missing', detail: 'NoItemToCheck' }],
              },
            },
          });

          yield* item.delete(guardKey);
          let checkedTombstone = false;
          const tombstoned = yield* conformanceTable
            .transact([
              yield* item.tx.check(guardKey, () => {
                checkedTombstone = true;
                return true;
              }),
            ])
            .pipe(Effect.result);
          expect(tombstoned).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { operations: [{ status: 'missing' }] } },
          });
          expect(checkedTombstone).toBe(false);
        }),
      );
    });

    it('reads a get-and-check entity at commit time, not at preparation', async () => {
      await run(
        Effect.gen(function* () {
          const guardKey = { itemId: 'checked-stale', category: 'a' };
          yield* item.insert({
            ...guardKey,
            label: 'checked-stale',
            value: 1,
          });
          // The invariant names the value transact will read, not the value
          // that was current when the op was built.
          const check = yield* item.tx.check(
            guardKey,
            ({ value }) => value === 2,
          );
          yield* item.getAndUpdate(guardKey, { value: 2 });
          const write = yield* item.tx.insert({
            itemId: 'behind-fresh-check',
            category: 'a',
            label: 'behind-fresh-check',
            value: 1,
          });

          yield* conformanceTable.transact([check, write]);
          expect(
            yield* item.get({ itemId: 'behind-fresh-check', category: 'a' }),
          ).not.toBeNull();
        }),
      );
    });

    it('commits behind a passing check and rolls back every write behind a failing one', async () => {
      await run(
        Effect.gen(function* () {
          const guard = yield* item.insert({
            itemId: 'guard',
            category: 'a',
            label: 'guard',
            value: 1,
          });
          const written = yield* item.tx.insert({
            itemId: 'written',
            category: 'a',
            label: 'written',
            value: 1,
          });
          expect(
            yield* conformanceTable.transact([
              written,
              yield* item.tx.unchanged(guard),
            ]),
          ).toEqual([
            expect.objectContaining({ value: expect.anything() }),
            null,
          ]);
          expect(
            yield* item.get({ itemId: 'written', category: 'a' }),
          ).not.toBeNull();

          yield* item.getAndUpdate(
            { itemId: 'guard', category: 'a' },
            {
              value: 2,
            },
          );
          const blocked = yield* item.tx.insert({
            itemId: 'blocked',
            category: 'a',
            label: 'blocked',
            value: 1,
          });
          const stale = yield* conformanceTable
            .transact([blocked, yield* item.tx.unchanged(guard)])
            .pipe(Effect.result);
          expect(stale._tag).toBe('Failure');
          expect(
            yield* item.get({ itemId: 'blocked', category: 'a' }),
          ).toBeNull();

          const current = required(
            yield* item.get({ itemId: 'guard', category: 'a' }),
          );
          yield* item.delete({ itemId: 'guard', category: 'a' });
          const afterDelete = yield* conformanceTable
            .transact([yield* item.tx.unchanged(current)])
            .pipe(Effect.result);
          expect(afterDelete._tag).toBe('Failure');
          expect(
            yield* conformanceTable.transact([
              yield* item.tx.exists({ itemId: 'guard', category: 'a' }),
            ]),
          ).toEqual([null]);
        }),
      );
    });

    it('reports every operation when a transacted check fails', async () => {
      await run(
        Effect.gen(function* () {
          const first = yield* item.insert({
            itemId: 'first',
            category: 'a',
            label: 'first',
            value: 1,
          });
          const second = yield* item.insert({
            itemId: 'second',
            category: 'a',
            label: 'second',
            value: 1,
          });
          yield* item.getAndUpdate(
            { itemId: 'second', category: 'a' },
            {
              value: 9,
            },
          );

          const write = yield* item.tx.insert({
            itemId: 'third',
            category: 'a',
            label: 'third',
            value: 1,
          });
          const failed = yield* conformanceTable
            .transact([
              yield* item.tx.unchanged(first),
              yield* item.tx.unchanged(second),
              write,
            ])
            .pipe(Effect.result);
          expect(failed._tag).toBe('Failure');
          if (failed._tag === 'Failure') {
            const reason = failed.failure.reason;
            expect(reason._tag).toBe('TransactFailed');
            if (reason._tag === 'TransactFailed') {
              expect(
                reason.operations.map((entry) => entry.op.operationKind),
              ).toEqual(['checkOp', 'checkOp', 'insertOp']);
              expect(
                reason.operations.map((entry) => entry.op.entityName),
              ).toEqual(['Item', 'Item', 'Item']);
              expect(reason.operations[0]?.status).toBe('passed');
              expect(reason.operations[1]?.status).toBe('stale');
              expect(reason.operations[2]?.op).toBe(write);
            }
          }
          expect(
            yield* item.get({ itemId: 'third', category: 'a' }),
          ).toBeNull();

          const refusedEarly = yield* conformanceTable
            .transact([
              yield* item.tx.unchanged(first),
              yield* item.tx.unchanged(second),
              yield* item.tx.update(
                { itemId: 'absent', category: 'a' },
                { value: 1 },
              ),
            ])
            .pipe(Effect.result);
          expect(refusedEarly).toMatchObject({
            _tag: 'Failure',
            failure: {
              reason: {
                _tag: 'TransactFailed',
                operations: [
                  { status: 'not-evaluated' },
                  { status: 'not-evaluated' },
                  { status: 'missing', detail: 'NoItemToUpdate' },
                ],
              },
            },
          });

          const refreshed = required(
            yield* item.get({ itemId: 'second', category: 'a' }),
          );
          expect(
            yield* conformanceTable.transact([
              yield* item.tx.unchanged(first),
              yield* item.tx.unchanged(refreshed),
              yield* item.tx.notExists({ itemId: 'absent', category: 'a' }),
            ]),
          ).toEqual([null, null, null]);

          const update = yield* item.tx.update(
            { itemId: 'first', category: 'a' },
            { value: 5 },
          );
          const duplicate = yield* conformanceTable
            .transact([update, yield* item.tx.unchanged(first)])
            .pipe(Effect.result);
          expect(duplicate).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { _tag: 'DuplicateTransactionTarget' } },
          });
        }),
      );
    });

    it('pages through excluded tombstones with after and hasMore', async () => {
      await run(
        Effect.gen(function* () {
          for (const [itemId, label] of [
            ['one', 'a'],
            ['two', 'b'],
            ['three', 'c'],
            ['four', 'd'],
          ] as const) {
            yield* item.insert({ itemId, category: 'a', label, value: 1 });
          }
          yield* item.delete({ itemId: 'two', category: 'a' });

          const first = yield* item.query(
            'byLabel',
            { pk: { category: 'a' }, beginsWith: { label: '' } },
            { limit: 2, excludeDeleted: true },
          );
          expect(first.items.map(({ value }) => value.itemId)).toEqual([
            'one',
            'three',
          ]);
          expect(first.hasMore).toBe(true);

          const second = yield* item.query(
            'byLabel',
            { pk: { category: 'a' }, beginsWith: { label: '' } },
            {
              limit: 2,
              excludeDeleted: true,
              after: first.items.at(-1)!,
            },
          );
          expect(second.items.map(({ value }) => value.itemId)).toEqual([
            'four',
          ]);
          expect(second.hasMore).toBe(false);

          const descending = yield* item.query(
            'byLabel',
            { pk: { category: 'a' }, '<=': null },
            { limit: 2 },
          );
          expect(descending.items.map(({ value }) => value.itemId)).toEqual([
            'four',
            'three',
          ]);
          expect(descending.hasMore).toBe(true);
          const descendingRest = yield* item.query(
            'byLabel',
            { pk: { category: 'a' }, '<=': null },
            { after: descending.items.at(-1)! },
          );
          expect(descendingRest.items.map(({ value }) => value.itemId)).toEqual(
            ['two', 'one'],
          );
          expect(descendingRest.hasMore).toBe(false);

          const primary = yield* item.query(
            'primary',
            { pk: { category: 'a' }, '>=': null },
            { limit: 3 },
          );
          expect(primary.hasMore).toBe(true);
          const primaryRest = yield* item.query(
            'primary',
            { pk: { category: 'a' }, '>=': null },
            { after: primary.items.at(-1)! },
          );
          expect(primaryRest.items.length).toBe(1);
          expect(primaryRest.hasMore).toBe(false);

          for (const itemId of ['tie-1', 'tie-2', 'tie-3']) {
            yield* item.insert({
              itemId,
              category: 'ties',
              label: 'same',
              value: 1,
            });
          }
          const seen: string[] = [];
          let page = yield* item.query(
            'byLabel',
            { pk: { category: 'ties' }, '=': { label: 'same' } },
            { limit: 1 },
          );
          seen.push(...page.items.map(({ value }) => value.itemId));
          while (page.hasMore) {
            page = yield* item.query(
              'byLabel',
              { pk: { category: 'ties' }, '=': { label: 'same' } },
              { limit: 1, after: page.items.at(-1)! },
            );
            seen.push(...page.items.map(({ value }) => value.itemId));
          }
          expect(seen.sort()).toEqual(['tie-1', 'tie-2', 'tie-3']);
        }),
      );
    });

    it('persists and resets a single entity record', async () => {
      await run(
        Effect.gen(function* () {
          const initial = yield* config.get();
          expect(initial.value).toEqual({ theme: 'light', count: 0 });
          expect(initial.meta).toEqual({
            _e: 'Config',
            _v: 'v1',
            _u: '',
          });

          const missingOp = yield* conformanceTable
            .transact([yield* config.tx.update({ theme: 'dark' })])
            .pipe(Effect.result);
          expect(missingOp).toMatchObject({
            _tag: 'Failure',
            failure: {
              reason: {
                _tag: 'TransactFailed',
                operations: [{ status: 'missing', detail: 'NoItemToUpdate' }],
              },
            },
          });

          const updated = yield* config.getAndUpdate(({ count }) => ({
            theme: 'dark',
            count: count + 1,
          }));
          expect(updated.value).toEqual({ theme: 'dark', count: 1 });
          const refusedSingle = yield* config
            .getAndUpdate({ count: 99 }, { check: () => false })
            .pipe(Effect.result);
          expect(refusedSingle).toMatchObject({
            _tag: 'Failure',
            failure: { reason: { _tag: 'CheckRefused' } },
          });
          expect(yield* config.get()).toEqual(updated);

          const op = yield* config.tx.update({ count: 2 });
          yield* conformanceTable.transact([op]);
          expect((yield* config.get()).value.count).toBe(2);

          // A held op reads at commit time, so a concurrent write does not
          // make it stale; an invariant is what a caller guards a decision with.
          const held = yield* config.tx.update(({ count }) => ({
            count: count + 1,
          }));
          yield* config.getAndUpdate({ count: 4 });
          yield* conformanceTable.transact([held]);
          expect((yield* config.get()).value.count).toBe(5);

          const refusedOp = yield* config.tx.update(
            { count: 7 },
            { check: ({ count }) => count === 99 },
          );
          const refusedBatch = yield* conformanceTable
            .transact([refusedOp])
            .pipe(Effect.result);
          expect(refusedBatch).toMatchObject({
            _tag: 'Failure',
            failure: {
              reason: {
                _tag: 'TransactFailed',
                operations: [{ status: 'refused' }],
              },
            },
          });
          expect((yield* config.get()).value.count).toBe(5);

          const lww = yield* config.tx.update(
            { count: 8 },
            { lastWriteWins: true },
          );
          yield* config.getAndUpdate({ count: 6 });
          yield* conformanceTable.transact([lww]);
          expect((yield* config.get()).value.count).toBe(8);

          const reset = yield* config.reset();
          expect(reset.value).toEqual({ theme: 'light', count: 0 });
          expect(reset.meta._u).not.toBe('');
          expect(yield* config.get()).toEqual(reset);
        }),
      );
    });

    it('removes only the selected entity type', async () => {
      await run(
        Effect.gen(function* () {
          yield* item.insert({
            itemId: 'remove',
            category: 'a',
            label: 'remove',
            value: 1,
          });
          yield* otherItem.insert({
            itemId: 'keep',
            category: 'a',
            label: 'keep',
          });
          expect(
            yield* item.danger.removeAllItems('I KNOW WHAT I AM DOING'),
          ).toEqual({
            itemsDeleted: 1,
          });
          expect(
            yield* item.get({ itemId: 'remove', category: 'a' }),
          ).toBeNull();
          expect(
            yield* otherItem.get({ itemId: 'keep', category: 'a' }),
          ).not.toBeNull();
          expect(
            yield* StdTable.dangerouslyRemoveAllItems(
              conformanceTable,
              'I KNOW WHAT I AM DOING',
            ),
          ).toEqual({ itemsDeleted: 1 });
          expect(
            yield* otherItem.get({ itemId: 'keep', category: 'a' }),
          ).toBeNull();
        }),
      );
    });

    it('records its snapshot as internal entities that scans and table-wide removal skip', async () => {
      await run(
        Effect.gen(function* () {
          const { contract } = yield* StdTableService(
            conformanceTable.meta.logicalName,
          );
          // An adapter whose setup recorded the snapshot already starts over.
          for (const entity of Object.values(SnapshotEntities))
            yield* contract.hardDeleteEntityItems(entity.name);
          const check = checkTableSnapshot({
            contract,
            snapshot: TableSnapshot.capture(conformanceTable),
            mode: 'persistent',
            wipe: () => Effect.die('a persistent table is never wiped'),
          });
          expect(yield* check).toEqual({ kind: 'first', adopted: false });
          const stored = yield* readStoredSnapshot(contract);
          expect(stored.snapshot?.meta._e).toBe('__snapshot');
          expect(stored.entities.map(({ meta }) => meta._e)).toContain(
            '__snapshot_entity',
          );
          expect(stored.versions.length).toBeGreaterThan(0);

          yield* otherItem.insert({
            itemId: 'row',
            category: 'a',
            label: 'row',
          });
          const scanned = Array.from(
            yield* Stream.runCollect(StdTable.scan(conformanceTable)),
          );
          expect(scanned.map(({ meta }) => meta._e)).toEqual(['OtherItem']);
          expect(
            yield* StdTable.dangerouslyRemoveAllItems(
              conformanceTable,
              'I KNOW WHAT I AM DOING',
            ),
          ).toEqual({ itemsDeleted: 1 });
          expect(yield* readStoredSnapshot(contract)).toEqual(stored);
          expect(yield* check).toEqual({ kind: 'unchanged' });
        }),
      );
    });

    it('takes an unchanged table on one read of __snapshot', async () => {
      await run(
        Effect.gen(function* () {
          const { contract } = yield* StdTableService(
            conformanceTable.meta.logicalName,
          );
          for (const entity of Object.values(SnapshotEntities))
            yield* contract.hardDeleteEntityItems(entity.name);
          const reads = { getItem: 0, queryItems: 0, scanItems: 0 };
          const counted: typeof contract = {
            ...contract,
            getItem: (key, options) => {
              reads.getItem++;
              return contract.getItem(key, options);
            },
            queryItems: (query) => {
              reads.queryItems++;
              return contract.queryItems(query);
            },
            scanItems: (scan) => {
              reads.scanItems++;
              return contract.scanItems(scan);
            },
          };
          const check = checkTableSnapshot({
            contract: counted,
            snapshot: TableSnapshot.capture(conformanceTable),
            mode: 'persistent',
            wipe: () => Effect.die('a persistent table is never wiped'),
          });
          expect(yield* check).toEqual({ kind: 'first', adopted: false });
          expect(reads.queryItems).toBeGreaterThan(0);
          reads.getItem = reads.queryItems = reads.scanItems = 0;
          expect(yield* check).toEqual({ kind: 'unchanged' });
          expect(reads).toEqual({ getItem: 1, queryItems: 0, scanItems: 0 });
        }),
      );
    });

    it('supports every portable sort condition and direction', async () => {
      await run(
        Effect.gen(function* () {
          for (const label of ['a', 'b', 'c', 'd']) {
            yield* item.insert({
              itemId: label,
              category: 'a',
              label,
              value: 1,
            });
          }

          const less = yield* item.query('byLabel', {
            pk: { category: 'a' },
            '<': { label: 'd' },
          });
          expect(less.items.map(({ value }) => value.label)).toEqual([
            'c',
            'b',
            'a',
          ]);
          const greater = yield* item.query('byLabel', {
            pk: { category: 'a' },
            '>=': { label: 'c' },
          });
          expect(greater.items.map(({ value }) => value.label)).toEqual([
            'c',
            'd',
          ]);
          const lessOrEqual = yield* item.query('byLabel', {
            pk: { category: 'a' },
            '<=': { label: 'b' },
          });
          expect(lessOrEqual.items.map(({ value }) => value.label)).toEqual([
            'b',
            'a',
          ]);
          const greaterThan = yield* item.query('byLabel', {
            pk: { category: 'a' },
            '>': { label: 'b' },
          });
          expect(greaterThan.items.map(({ value }) => value.label)).toEqual([
            'c',
            'd',
          ]);
          const between = yield* item.query('byLabel', {
            pk: { category: 'a' },
            between: [{ label: 'b' }, { label: 'c' }],
          });
          expect(between.items.map(({ value }) => value.label)).toEqual([
            'b',
            'c',
          ]);
          const exact = yield* item.query('byLabel', {
            pk: { category: 'a' },
            '=': { label: 'b' },
          });
          expect(exact.items.map(({ value }) => value.label)).toEqual(['b']);
          const lsi = yield* item.query('byValue', {
            pk: { category: 'a' },
            beginsWith: { label: 'c' },
          });
          expect(lsi.items.map(({ value }) => value.label)).toEqual(['c']);

          const primary = yield* item.query('primary', {
            pk: { category: 'a' },
            beginsWith: { itemId: 'b' },
          });
          expect(primary.items.map(({ value }) => value.itemId)).toEqual(['b']);

          const unboundedAscending = yield* item.query('primary', {
            pk: { category: 'a' },
            '>=': null,
          });
          expect(
            unboundedAscending.items.map(({ value }) => value.itemId),
          ).toEqual(['a', 'b', 'c', 'd']);
          const unboundedDescending = yield* item.query('primary', {
            pk: { category: 'a' },
            '<=': null,
          });
          expect(
            unboundedDescending.items.map(({ value }) => value.itemId),
          ).toEqual(['d', 'c', 'b', 'a']);

          expect(
            (yield* item.query('primary', {
              pk: { category: 'missing' },
              '>=': null,
            })).items,
          ).toEqual([]);
        }),
      );
    });

    it('supports sparse compound indexes and rejects invalid queries', async () => {
      await run(
        Effect.gen(function* () {
          for (const value of [
            { itemId: 'a', category: 'a', segment: 'one', label: 'alpha' },
            { itemId: 'b', category: 'a', segment: 'one', label: 'alpine' },
            { itemId: 'c', category: 'a', segment: 'two', label: 'alpha' },
            { itemId: 'd', category: 'a', segment: 'one', label: null },
          ] as const) {
            yield* compoundItem.insert(value);
          }

          const compound = yield* compoundItem.query('bySegment', {
            pk: { category: 'a' },
            beginsWith: { segment: 'one', label: 'alp' },
          });
          expect(compound.items.map(({ value }) => value.itemId)).toEqual([
            'a',
            'b',
          ]);
          expect(compound.items.some(({ value }) => value.itemId === 'd')).toBe(
            false,
          );

          for (const effect of [
            compoundItem.query(
              'missing' as never,
              {
                pk: { category: 'a' },
                '>=': null,
              } as never,
            ),
            compoundItem.query(
              'primary',
              {
                pk: { category: 'a' },
                '>=': null,
              },
              { limit: 0 },
            ),
            compoundItem.query('primary', {
              pk: { category: 'a' },
              '>=': null,
              '<=': null,
            } as never),
          ]) {
            const result = yield* effect.pipe(Effect.result);
            expect(result).toMatchObject({
              _tag: 'Failure',
              failure: { reason: { _tag: 'InvalidQuery' } },
            });
          }
        }),
      );
    });

    it('keys rich values by key path, orders numbers, and skips absent branches', async () => {
      await run(
        Effect.gen(function* () {
          const dueAt = new Date('2026-09-01T09:00:00.000Z');
          const ranks = [10, -2.5, 9, 0, 100];
          for (const [index, rank] of ranks.entries()) {
            yield* doc.insert({
              docId: `d${index}`,
              board: { id: 'work' },
              rank,
              dueAt,
              owner:
                index % 2 === 0
                  ? { kind: 'team', teamId: 'core', seat: rank }
                  : { kind: 'user', userId: `u${index}` },
            });
          }

          const read = required(
            yield* doc.get({ 'board.id': 'work', docId: 'd0' }),
          );
          expect(read.value.dueAt).toBeInstanceOf(Date);
          expect(read.value.dueAt.getTime()).toBe(dueAt.getTime());

          const byRank = yield* doc.query('byRank', {
            pk: { 'board.id': 'work' },
            '>=': null,
          });
          expect(byRank.items.map(({ value }) => value.rank)).toEqual([
            -2.5, 0, 9, 10, 100,
          ]);
          const above = yield* doc.query('byRank', {
            pk: { 'board.id': 'work' },
            '>': { rank: 9 },
          });
          expect(above.items.map(({ value }) => value.rank)).toEqual([10, 100]);
          const firstPage = yield* doc.query(
            'byRank',
            { pk: { 'board.id': 'work' }, '>=': null },
            { limit: 2 },
          );
          const secondPage = yield* doc.query(
            'byRank',
            { pk: { 'board.id': 'work' }, '>=': null },
            { limit: 2, after: firstPage.items.at(-1)! },
          );
          expect(secondPage.items.map(({ value }) => value.rank)).toEqual([
            9, 10,
          ]);

          const team = yield* doc.query('byTeamSeat', {
            pk: { 'owner.teamId': 'core' },
            '>=': null,
          });
          // User-owned docs have no teamId, so they are not in this index.
          expect(team.items.map(({ value }) => value.docId)).toEqual([
            'd2',
            'd0',
            'd4',
          ]);

          const later = new Date('2027-01-01T00:00:00.000Z');
          const updated = yield* doc.getAndUpdate(
            { 'board.id': 'work', docId: 'd1' },
            { dueAt: later },
          );
          expect(updated.value.dueAt.getTime()).toBe(later.getTime());
        }),
      );
    });

    it('defaults query pages to 100 returned entities', async () => {
      await run(
        Effect.gen(function* () {
          for (let index = 0; index < 101; index++) {
            const id = String(index).padStart(3, '0');
            yield* item.insert({
              itemId: id,
              category: 'default-limit',
              label: id,
              value: index,
            });
          }
          const first = yield* item.query('primary', {
            pk: { category: 'default-limit' },
            '>=': null,
          });
          expect(first.items).toHaveLength(100);
          expect(first.hasMore).toBe(true);
          const second = yield* item.query(
            'primary',
            { pk: { category: 'default-limit' }, '>=': null },
            { after: first.items.at(-1)! },
          );
          expect(second.items).toHaveLength(1);
          expect(second.hasMore).toBe(false);
        }),
      );
    });

    describe('put stores another system’s Entity as it is', () => {
      // Update keys from the other system, all newer than this suite's local ones.
      const u = (n: number) => `01K${String(n).padStart(23, '0')}`;
      const foreign = (
        value: object,
        _u: string,
        options: { _d?: boolean; _e?: string; _v?: string } = {},
      ): Entity<unknown> => ({
        value,
        meta: {
          _e: options._e ?? 'Item',
          _v: options._v ?? 'v1',
          _u,
          _d: options._d ?? false,
        },
      });
      const recording = () => {
        const broadcasts: Entity<object>[] = [];
        const layer = Layer.merge(
          adapter.makeLayer(),
          Layer.succeed(Broadcaster, {
            broadcast: (entities) => broadcasts.push(...entities),
            changes: Stream.empty,
          }),
        );
        return {
          broadcasts,
          run: <A, E>(
            effect: Effect.Effect<
              A,
              E,
              StdTableService<typeof conformanceTable.meta.logicalName>
            >,
          ) =>
            Effect.runPromise(
              effect.pipe(
                Effect.provide(layer),
                Effect.provideService(Ulid, deterministicUlid),
              ),
            ),
        };
      };

      it('inserts, replaces when newer, skips when not, and keeps the given _u', async () => {
        const { broadcasts, run } = recording();
        await run(
          Effect.gen(function* () {
            const key = { itemId: 'put', category: 'p' };
            const first = yield* item.put(
              foreign({ ...key, label: 'first', value: 1 }, u(2)),
            );
            expect(first).toEqual({
              status: 'written',
              entity: {
                value: { ...key, label: 'first', value: 1 },
                meta: { _e: 'Item', _v: 'v1', _u: u(2), _d: false },
              },
            });
            expect((yield* item.get(key))?.meta._u).toBe(u(2));
            expect(broadcasts.map(({ meta }) => meta._u)).toEqual([u(2)]);

            for (const notNewer of [u(1), u(2)]) {
              const skipped = yield* item.put(
                foreign({ ...key, label: 'stale', value: 9 }, notNewer),
              );
              expect(skipped.status).toBe('skipped');
              expect(skipped.entity.meta._u).toBe(notNewer);
            }
            expect((yield* item.get(key))?.value.label).toBe('first');
            expect(broadcasts).toHaveLength(1);

            const replaced = yield* item.put(
              foreign({ ...key, label: 'second', value: 2 }, u(3)),
            );
            expect(replaced.status).toBe('written');
            expect(yield* item.get(key)).toEqual({
              value: { ...key, label: 'second', value: 2 },
              meta: { _e: 'Item', _v: 'v1', _u: u(3), _d: false },
            });
            expect(broadcasts.map(({ meta }) => meta._u)).toEqual([u(2), u(3)]);

            // Index keys come from the value, as for any other write.
            const byLabel = yield* item.query('byLabel', {
              pk: { category: 'p' },
              '=': { label: 'second' },
            });
            expect(byLabel.items.map(({ meta }) => meta._u)).toEqual([u(3)]);
            const byValue = yield* item.query('byValue', {
              pk: { category: 'p' },
              '>=': { label: 'first' },
            });
            expect(byValue.items.map(({ value }) => value.label)).toEqual([
              'second',
            ]);
          }),
        );
      });

      it('stores a tombstone as a tombstone', async () => {
        const { broadcasts, run } = recording();
        await run(
          Effect.gen(function* () {
            const key = { itemId: 'gone', category: 'p' };
            yield* item.put(foreign({ ...key, label: 'gone', value: 1 }, u(1)));
            const deleted = yield* item.put(
              foreign({ ...key, label: 'gone', value: 1 }, u(2), { _d: true }),
            );
            expect(deleted.status).toBe('written');
            expect((yield* item.get(key))?.meta).toMatchObject({
              _u: u(2),
              _d: true,
            });
            expect(yield* item.get(key, { excludeDeleted: true })).toBeNull();
            const visible = yield* item.query(
              'byLabel',
              { pk: { category: 'p' }, '=': { label: 'gone' } },
              { excludeDeleted: true },
            );
            expect(visible.items).toEqual([]);
            expect(broadcasts.at(-1)?.meta).toMatchObject({
              _u: u(2),
              _d: true,
            });

            // A tombstone never seen before is stored as one too.
            const unseen = yield* item.put(
              foreign(
                { itemId: 'unseen', category: 'p', label: 'unseen', value: 1 },
                u(3),
                {
                  _d: true,
                },
              ),
            );
            expect(unseen.status).toBe('written');
            expect(
              (yield* item.get({ itemId: 'unseen', category: 'p' }))?.meta._d,
            ).toBe(true);
          }),
        );
      });

      it('migrates an older version, and refuses a newer or invalid one', async () => {
        const { broadcasts, run } = recording();
        await run(
          Effect.gen(function* () {
            const key = { itemId: 'old', category: 'm' };
            const migrated = yield* migratedItem.put(
              foreign({ ...key, label: 'old' }, u(1), { _e: 'MigratedItem' }),
            );
            expect(migrated.entity).toEqual({
              value: { ...key, label: 'old', note: 'migrated' },
              meta: { _e: 'MigratedItem', _v: 'v2', _u: u(1), _d: false },
            });
            const contract = (yield* StdTableService(
              conformanceTable.meta.logicalName,
            )).contract;
            const stored = yield* contract.getItem({
              pk: encodeCompositeKey(['MigratedItem', 'm']),
              sk: encodeCompositeKey(['old']),
            });
            expect(stored?.data).toMatchObject({ _v: 'v2', note: 'migrated' });
            expect(stored?.meta._u).toBe(u(1));
            broadcasts.length = 0;

            const newer = yield* migratedItem
              .put(
                foreign({ ...key, label: 'future' }, u(2), {
                  _e: 'MigratedItem',
                  _v: 'v3',
                }),
              )
              .pipe(Effect.result);
            expect(newer).toMatchObject({
              _tag: 'Failure',
              failure: {
                reason: {
                  _tag: 'NewerVersion',
                  entity: 'MigratedItem',
                  version: 'v3',
                  latestVersion: 'v2',
                },
              },
            });

            const invalid = yield* item
              .put(
                foreign(
                  { itemId: 'bad', category: 'm', label: 'bad', value: 'x' },
                  u(2),
                ),
              )
              .pipe(Effect.result);
            expect(invalid).toMatchObject({
              _tag: 'Failure',
              failure: { reason: { _tag: 'DecodeFailed' } },
            });

            const otherKind = yield* item
              .put(
                foreign(
                  { itemId: 'bad', category: 'm', label: 'bad', value: 1 },
                  u(2),
                  {
                    _e: 'OtherItem',
                  },
                ),
              )
              .pipe(Effect.result);
            expect(otherKind).toMatchObject({
              _tag: 'Failure',
              failure: { reason: { _tag: 'DecodeFailed' } },
            });

            expect((yield* migratedItem.get(key))?.meta._u).toBe(u(1));
            expect(
              yield* item.get({ itemId: 'bad', category: 'm' }),
            ).toBeNull();
            expect(broadcasts).toEqual([]);
          }),
        );
      });

      it('puts inside transact beside another op, and yields null when not newer', async () => {
        const { broadcasts, run } = recording();
        await run(
          Effect.gen(function* () {
            const key = { itemId: 'row', category: 't' };
            const cursor = { itemId: 'cursor', category: 't' };
            const [written, inserted] = yield* conformanceTable.transact([
              yield* item.tx.put(
                foreign({ ...key, label: 'one', value: 1 }, u(5)),
              ),
              yield* otherItem.tx.insert({ ...cursor, label: 'page-1' }),
            ]);
            expect(written?.meta).toEqual({
              _e: 'Item',
              _v: 'v1',
              _u: u(5),
              _d: false,
            });
            expect(inserted.value.label).toBe('page-1');
            expect(broadcasts).toHaveLength(2);

            const [skipped, moved] = yield* conformanceTable.transact([
              yield* item.tx.put(
                foreign({ ...key, label: 'older', value: 2 }, u(4)),
              ),
              yield* otherItem.tx.update(cursor, { label: 'page-2' }),
            ]);
            expect(skipped).toBeNull();
            expect(moved.value.label).toBe('page-2');
            expect(broadcasts).toHaveLength(3);
            expect((yield* item.get(key))?.value.label).toBe('one');

            const [replaced] = yield* conformanceTable.transact([
              yield* item.tx.put(
                foreign({ ...key, label: 'newer', value: 3 }, u(6), {
                  _d: true,
                }),
              ),
            ]);
            expect(replaced?.meta).toMatchObject({ _u: u(6), _d: true });
            expect((yield* item.get(key))?.meta).toMatchObject({
              _u: u(6),
              _d: true,
            });
            expect(broadcasts).toHaveLength(4);
          }),
        );
      });

      // Its 150 writes through an emulated database (D1) can pass 5 s.
      it('puts a batch: newest wins inside it and against the table', async () => {
        const { broadcasts, run } = recording();
        await run(
          Effect.gen(function* () {
            const row = (itemId: string, label = itemId) => ({
              itemId,
              category: 'b',
              label,
              value: 1,
            });
            yield* item.put(foreign(row('b1'), u(5)));
            broadcasts.length = 0;

            const results = yield* item.put([
              foreign(row('b1', 'older'), u(4)),
              foreign(row('b2', 'first'), u(1)),
              foreign(row('b2', 'second'), u(2)),
              foreign(row('b3'), u(3), { _d: true }),
            ]);
            expect(results.map(({ status }) => status)).toEqual([
              'skipped',
              'skipped',
              'written',
              'written',
            ]);
            expect(results.map(({ entity }) => entity.meta._u)).toEqual([
              u(4),
              u(1),
              u(2),
              u(3),
            ]);
            expect(broadcasts.map(({ meta }) => meta._u)).toEqual([u(2), u(3)]);
            expect(
              (yield* item.get({ itemId: 'b1', category: 'b' }))?.value.label,
            ).toBe('b1');
            expect(
              (yield* item.get({ itemId: 'b2', category: 'b' }))?.value.label,
            ).toBe('second');
            expect(
              (yield* item.get({ itemId: 'b3', category: 'b' }))?.meta._d,
            ).toBe(true);

            expect(yield* item.put([])).toEqual([]);

            // More than one transaction's worth is written in chunks.
            const many = yield* item.put(
              Array.from({ length: 150 }, (_, index) =>
                foreign(
                  {
                    itemId: `m${String(index).padStart(3, '0')}`,
                    category: 'many',
                    label: 'many',
                    value: index,
                  },
                  u(10),
                ),
              ),
            );
            expect(many.every(({ status }) => status === 'written')).toBe(true);
            const page = yield* item.query(
              'primary',
              { pk: { category: 'many' }, '>=': null },
              { limit: 200 },
            );
            expect(page.items).toHaveLength(150);

            // One Entity this code cannot read fails the batch before any write.
            const refused = yield* item
              .put([
                foreign(row('c1'), u(1)),
                foreign(row('c2'), u(1), { _v: 'v9' }),
              ])
              .pipe(Effect.result);
            expect(refused).toMatchObject({
              _tag: 'Failure',
              failure: { reason: { _tag: 'NewerVersion' } },
            });
            expect(yield* item.get({ itemId: 'c1', category: 'b' })).toBeNull();
          }),
        );
      }, 30_000);
    });
  });

  it('decodes and migrates stored older schema versions', async () => {
    await run(
      Effect.gen(function* () {
        const inserted = yield* migratedItem.insert({
          itemId: 'one',
          category: 'a',
          label: 'legacy',
          note: 'current',
        });
        const contract = (yield* StdTableService(
          conformanceTable.meta.logicalName,
        )).contract;
        const key = {
          pk: encodeCompositeKey(['MigratedItem', 'a']),
          sk: encodeCompositeKey(['one']),
        };
        const stored = yield* contract.getItem(key);
        expect(stored).not.toBeNull();
        yield* contract.writeItem({
          item: {
            ...stored!,
            data: {
              _v: 'v1',
              itemId: 'one',
              category: 'a',
              label: 'legacy',
            },
          },
          condition: { kind: 'updated', value: inserted.meta._u },
        });

        const migrated = yield* migratedItem.get({
          itemId: 'one',
          category: 'a',
        });
        expect(migrated?.value.note).toBe('migrated');
        expect(migrated?.meta).toHaveProperty('_v', 'v2');
        expect((yield* contract.getItem(key))?.data._v).toBe('v1');
      }),
    );
  });

  it('round-trips arbitrarily nested converted values and migrates them', async () => {
    await run(
      Effect.gen(function* () {
        const original = richValue('r1', 7);
        const inserted = yield* rich.insert(original);
        expect(Equal.equals(inserted.value, original)).toBe(true);

        // Storage holds plain JSON: strings, numbers, and nulls, never objects
        // like Date, BigInt, Option, or Duration.
        const contract = (yield* StdTableService(
          conformanceTable.meta.logicalName,
        )).contract;
        const key = {
          pk: encodeCompositeKey(['Rich', 'rich']),
          sk: encodeCompositeKey(['r1']),
        };
        const stored = yield* contract.getItem(key);
        expect(JSON.parse(JSON.stringify(stored!.data))).toEqual(stored!.data);
        expect(stored!.data).toMatchObject({
          _v: 'v2',
          createdAt: '2026-01-02T03:04:05.006Z',
          size: '12345678901234567890',
          closedAt: '2026-02-01T00:00:00.000Z',
          timeout: 90_000,
          window: { _v: 'v1', from: '2026-03-01T00:00:00.000Z', to: null },
          history: [{ at: '2026-01-03T00:00:00.000Z', note: 'opened' }, {}],
          byDay: { monday: '2026-01-05T00:00:00.000Z' },
          event: { kind: 'due', at: '2026-04-01T00:00:00.000Z' },
        });

        const read = required(
          yield* rich.get({ category: 'rich', richId: 'r1' }),
        );
        expect(Equal.equals(read.value, original)).toBe(true);
        expect(read.value.createdAt).toBeInstanceOf(Date);
        expect(read.value.size).toBe(12345678901234567890n);
        expect(Duration.toMillis(read.value.timeout)).toBe(90_000);

        const moved = new Date('2026-05-01T00:00:00.000Z');
        const updated = yield* rich.getAndUpdate(
          { category: 'rich', richId: 'r1' },
          (current) => ({
            history: [...current.history, { at: moved, note: 'closed' }],
            closedAt: Option.none(),
          }),
        );
        expect(updated.value.history.at(-1)?.at.getTime()).toBe(
          moved.getTime(),
        );
        expect(Option.isNone(updated.value.closedAt)).toBe(true);

        const byKind = yield* rich.query('byEventKind', {
          pk: { 'event.kind': 'due' },
          '>=': null,
        });
        expect(byKind.items.map(({ value }) => value.richId)).toEqual(['r1']);

        // A row written by v1 code: its migration receives a real Date.
        const { rank: _rank, ...v1Data } = (yield* contract.getItem(key))!.data;
        yield* contract.writeItem({
          item: {
            ...(yield* contract.getItem(key))!,
            data: { ...v1Data, _v: 'v1' },
          },
          condition: { kind: 'updated', value: updated.meta._u },
        });
        const migrated = required(
          yield* rich.get({ category: 'rich', richId: 'r1' }),
        );
        expect(migrated.meta._v).toBe('v2');
        expect(migrated.value.rank).toBe(2026);
        expect(migrated.value.history).toHaveLength(3);
      }),
    );
  });

  it('filters Change Notices by converted values', async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const byDate = yield* Effect.forkChild(
          Stream.runCollect(
            rich
              .subscribe({ createdAt: new Date('2026-01-02T03:04:05.006Z') })
              .pipe(Stream.take(1)),
          ),
        );
        const byNested = yield* Effect.forkChild(
          Stream.runCollect(
            rich
              .subscribe({
                window: {
                  from: new Date('2026-03-01T00:00:00.000Z'),
                  to: null,
                },
                closedAt: Option.some(
                  DateTime.makeUnsafe('2026-02-01T00:00:00.000Z'),
                ),
              })
              .pipe(Stream.take(1)),
          ),
        );
        yield* Effect.sleep('20 millis');

        yield* rich.insert({
          ...richValue('other', 1),
          createdAt: new Date('2030-01-01T00:00:00.000Z'),
          window: { from: new Date('2030-01-01T00:00:00.000Z'), to: null },
        });
        yield* rich.insert(richValue('match', 2));

        const [dateNotices, nestedNotices] = [
          yield* Fiber.join(byDate),
          yield* Fiber.join(byNested),
        ];
        expect(dateNotices.map(({ value }) => value.richId)).toEqual(['match']);
        expect(nestedNotices.map(({ value }) => value.richId)).toEqual([
          'match',
        ]);
      }).pipe(
        Effect.provide(Layer.merge(adapter.makeLayer(), defaultBroadcaster)),
        Effect.provideService(Ulid, deterministicUlid),
      ),
    );
  });

  it('normalizes schema decoding failures', async () => {
    await run(
      Effect.gen(function* () {
        const inserted = yield* item.insert({
          itemId: 'invalid',
          category: 'a',
          label: 'invalid',
          value: 1,
        });
        const contract = (yield* StdTableService(
          conformanceTable.meta.logicalName,
        )).contract;
        const key = {
          pk: encodeCompositeKey(['Item', 'a']),
          sk: encodeCompositeKey(['invalid']),
        };
        const stored = yield* contract.getItem(key);
        yield* contract.writeItem({
          item: {
            ...stored!,
            data: { ...stored!.data, value: 'not-a-number' },
          },
          condition: { kind: 'updated', value: inserted.meta._u },
        });
        const result = yield* item
          .get({ itemId: 'invalid', category: 'a' })
          .pipe(Effect.result);
        expect(result).toMatchObject({
          _tag: 'Failure',
          failure: { reason: { _tag: 'DecodeFailed' } },
        });
      }),
    );
  });

  it('delivers Change Notices to entity-filtered and table-wide subscribers', async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const filtered = yield* Effect.forkChild(
          Stream.runCollect(
            item.subscribe({ category: 'notify' }).pipe(Stream.take(1)),
          ),
        );
        const tableWide = yield* Effect.forkChild(
          Stream.runCollect(conformanceTable.subscribe().pipe(Stream.take(2))),
        );
        yield* Effect.sleep('20 millis');

        yield* item.insert({
          itemId: 'skip',
          category: 'ignore',
          label: 'skip',
          value: 1,
        });
        yield* item.insert({
          itemId: 'match',
          category: 'notify',
          label: 'match',
          value: 1,
        });

        const notices = yield* Fiber.join(filtered);
        expect(notices).toHaveLength(1);
        expect(notices[0]?.value).toMatchObject({
          itemId: 'match',
          category: 'notify',
        });

        expect(yield* Fiber.join(tableWide)).toHaveLength(2);
      }).pipe(
        Effect.provide(Layer.merge(adapter.makeLayer(), defaultBroadcaster)),
        Effect.provideService(Ulid, deterministicUlid),
      ),
    );
  });
};
