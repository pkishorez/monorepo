import { DateTime, Effect, Fiber, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Broadcaster,
  defaultBroadcaster,
  Ulid,
  type Entity,
} from '../../../../core/index.js';
import { encodeCompositeKey } from '../../shared/entity/key/index.js';
import { StdTableService } from '../../shared/table-contract/index.js';
import { SnapshotEntities } from '../../shared/definition/index.js';
import { TableSnapshot } from '../../../../snapshot/index.js';
import { checkTableSnapshot } from '../../../migrations/prepare/check.js';
import {
  foreign,
  makeHarness,
  u,
  type PortableConformanceAdapter,
} from './harness.js';
import { conformanceTable, richValue } from './table.js';

const { item, otherItem, config, migratedItem, rich } =
  conformanceTable.entities;

export const runSharedConformance = (
  adapter: PortableConformanceAdapter,
): void => {
  const { deterministicUlid, run, recording } = makeHarness(adapter);

  describe(`shared conformance: ${adapter.name}`, () => {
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
          expect(dateNotices.map(({ value }) => value.richId)).toEqual([
            'match',
          ]);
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
            Stream.runCollect(
              conformanceTable.subscribe().pipe(Stream.take(2)),
            ),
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

    describe('put stores another system’s Entity as it is', () => {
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
    });
  });
};
