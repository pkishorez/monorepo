import { Duration, Effect, Equal, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Broadcaster, Ulid, type Entity } from '../../../../core/index.js';
import { encodeCompositeKey } from '../../shared/entity/key/index.js';
import { StdTable } from '../../table/index.js';
import { StdTableService } from '../../shared/table-contract/index.js';
import { SnapshotEntities } from '../../shared/definition/index.js';
import { TableSnapshot } from '../../../../snapshot/index.js';
import { checkTableSnapshot } from '../../../migrations/prepare/check.js';
import { readStoredSnapshot } from '../../shared/table-snapshot/index.js';
import {
  foreign,
  makeHarness,
  required,
  u,
  type PortableConformanceAdapter,
} from './harness.js';
import { conformanceTable, richValue } from './table.js';

const { item, otherItem, compoundItem, doc, rich } = conformanceTable.entities;

export const runStorageConformance = (
  adapter: PortableConformanceAdapter,
): void => {
  const { deterministicUlid, run, recording } = makeHarness(adapter);

  describe(`storage conformance: ${adapter.name}`, () => {
    it('removes rows in a transaction, or none when a check in it fails', async () => {
      await run(
        Effect.gen(function* () {
          const { contract } = yield* StdTableService(
            conformanceTable.meta.logicalName,
          );
          for (const itemId of ['one', 'two', 'three'])
            yield* item.insert({
              itemId,
              category: 'a',
              label: itemId,
              value: 1,
            });
          const rows = (yield* contract.scanItems({
            limit: 1000,
          })).items.filter(({ meta }) => meta._e === 'Item');
          expect(rows).toHaveLength(3);
          const [one, two, three] = rows.map(({ pk, sk }) => ({ pk, sk }));
          const left = Effect.map(
            contract.scanItems({ limit: 1000 }),
            ({ items }) =>
              items.filter(({ meta }) => meta._e === 'Item').length,
          );
          const refused = yield* contract
            .transactWriteItems([
              { kind: 'delete', key: one! },
              {
                kind: 'check',
                key: two!,
                condition: { kind: 'not-exists' },
              },
            ])
            .pipe(Effect.result);
          expect(refused).toMatchObject({
            failure: { _tag: 'ConditionFailure' },
          });
          expect(yield* left).toBe(3);
          yield* contract.transactWriteItems([
            { kind: 'delete', key: one! },
            { kind: 'delete', key: two! },
            { kind: 'check', key: three!, condition: { kind: 'exists' } },
          ]);
          expect(yield* left).toBe(1);
        }),
      );
    });

    it('goes on with a scan after a row that is gone', async () => {
      await run(
        Effect.gen(function* () {
          const { contract } = yield* StdTableService(
            conformanceTable.meta.logicalName,
          );
          for (const itemId of ['one', 'two', 'three'])
            yield* item.insert({
              itemId,
              category: 'a',
              label: itemId,
              value: 1,
            });
          const all = (yield* contract.scanItems({ limit: 1000 })).items;
          const { pk, sk } = all[1]!;
          yield* contract.hardDeleteItem({ pk, sk });
          const rest = yield* contract.scanItems({
            limit: 1000,
            startAfter: { pk, sk },
          });
          expect(rest.items).toEqual(all.slice(2));
        }),
      );
    });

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
    }, 30_000);

    it('round-trips arbitrarily nested converted values and migrates them', async () => {
      await run(
        Effect.gen(function* () {
          const original = richValue('r1', 7);
          const inserted = yield* rich.insert(original);
          expect(Equal.equals(inserted.value, original)).toBe(true);

          const contract = (yield* StdTableService(
            conformanceTable.meta.logicalName,
          )).contract;
          const key = {
            pk: encodeCompositeKey(['Rich', 'rich']),
            sk: encodeCompositeKey(['r1']),
          };
          const stored = yield* contract.getItem(key);
          expect(JSON.parse(JSON.stringify(stored!.data))).toEqual(
            stored!.data,
          );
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

          const { rank: _rank, ...v1Data } = (yield* contract.getItem(key))!
            .data;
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

    describe('put stores another system’s Entity as it is', () => {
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
};
