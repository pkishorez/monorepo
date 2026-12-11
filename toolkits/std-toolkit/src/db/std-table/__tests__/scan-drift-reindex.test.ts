import { Effect, Fiber, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Broadcaster, defaultBroadcaster } from '../../../core/index.js';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../table/index.js';
import { contractLayer } from '../shared/table-contract/index.js';
import { makeDeterministicContract } from './deterministic-contract.js';

describe('scan, drift, and reindex', () => {
  it('detects index drift, repairs it without a new _u or broadcast, and clears on the next check', async () => {
    const before = StdTable.define('drift-test')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const after = StdTable.define('drift-test')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const schema = EntityESchema.make('Note', 'noteId', {
      notebook: Schema.String,
      status: Schema.String,
    }).build();
    const beforeTable = StdTable.make(before, {
      notes: before
        .entity(schema)
        .primary({ pk: ['notebook'] })
        .build(),
    });
    const afterTable = StdTable.make(after, {
      notes: after
        .entity(schema)
        .primary({ pk: ['notebook'] })
        .index('GSI1', 'byStatus', { pk: ['notebook'], sk: ['status'] })
        .build(),
    });

    const deterministic = makeDeterministicContract(
      beforeTable.meta.logicalName,
    );
    const layer = contractLayer(
      beforeTable.meta.logicalName,
      deterministic.contract,
    );

    const notice = await Effect.runPromise(
      Effect.gen(function* () {
        yield* beforeTable.entities.notes.insert({
          noteId: 'a1',
          notebook: 'news',
          status: 'open',
        });
        yield* deterministic.contract.writeItem({
          item: {
            pk: 'internal',
            sk: 'snapshot',
            meta: { _e: '__snapshot', _u: 'old', _d: false },
            data: { _v: 'v2' },
            keys: {},
          },
        });
        const heard = yield* Effect.forkChild(
          Stream.runCollect(afterTable.subscribe().pipe(Stream.take(1))),
        );
        yield* Effect.sleep('5 millis');
        const scanned = Array.from(
          yield* Stream.runCollect(StdTable.scan(afterTable)),
        );
        expect(scanned).toHaveLength(1);
        const stored = scanned[0]!;
        expect(stored.keys).not.toHaveProperty('GSI1PK');

        const before = yield* StdTable.drift(afterTable, stored);
        expect(before.drifted).toBe(true);
        expect(before.currentForm.keys.GSI1PK).toBeDefined();
        expect(before.currentForm.meta._u).toBe(stored.meta._u);

        yield* StdTable.reindex(afterTable, before.currentForm);

        const rescanned = Array.from(
          yield* Stream.runCollect(StdTable.scan(afterTable)),
        );
        expect(rescanned).toHaveLength(1);
        const repaired = rescanned[0]!;
        expect(repaired.meta._u).toBe(stored.meta._u);
        expect(repaired.keys.GSI1PK).toBeDefined();

        const after = yield* StdTable.drift(afterTable, repaired);
        expect(after.drifted).toBe(false);

        // A table-wide subscriber never hears of the internal entities.
        (yield* Broadcaster).broadcast([
          {
            value: {},
            meta: { _e: '__snapshot', _v: 'v1', _u: 'new', _d: false },
          },
        ]);
        yield* afterTable.entities.notes.insert({
          noteId: 'a2',
          notebook: 'news',
          status: 'open',
        });
        const [received] = yield* Fiber.join(heard);
        return received;
      }).pipe(Effect.provide(layer), Effect.provide(defaultBroadcaster)),
    );

    expect((notice?.value as { noteId?: string } | undefined)?.noteId).toBe(
      'a2',
    );
  });

  it('fails with ReindexConflict when the row changed since it was read', async () => {
    const before = StdTable.define('drift-conflict-test')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const after = StdTable.define('drift-conflict-test')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const schema = EntityESchema.make('Note', 'noteId', {
      notebook: Schema.String,
      status: Schema.String,
    }).build();
    const beforeTable = StdTable.make(before, {
      notes: before
        .entity(schema)
        .primary({ pk: ['notebook'] })
        .build(),
    });
    const afterTable = StdTable.make(after, {
      notes: after
        .entity(schema)
        .primary({ pk: ['notebook'] })
        .index('GSI1', 'byStatus', { pk: ['notebook'], sk: ['status'] })
        .build(),
    });

    const deterministic = makeDeterministicContract(
      beforeTable.meta.logicalName,
    );
    const layer = contractLayer(
      beforeTable.meta.logicalName,
      deterministic.contract,
    );

    const outcome = await Effect.runPromise(
      Effect.gen(function* () {
        yield* beforeTable.entities.notes.insert({
          noteId: 'b1',
          notebook: 'news',
          status: 'open',
        });
        const scanned = Array.from(
          yield* Stream.runCollect(StdTable.scan(afterTable)),
        );
        const stored = scanned[0]!;
        const { currentForm } = yield* StdTable.drift(afterTable, stored);
        yield* afterTable.entities.notes.getAndUpdate(
          { noteId: 'b1', notebook: 'news' },
          { status: 'closed' },
        );
        return yield* StdTable.reindex(afterTable, currentForm).pipe(
          Effect.result,
        );
      }).pipe(Effect.provide(layer)),
    );

    expect(outcome._tag).toBe('Failure');
    if (outcome._tag === 'Failure')
      expect(outcome.failure.reason._tag).toBe('ReindexConflict');
  });

  it('fails with PrimaryKeyDrift when the current definition derives a different primary key', async () => {
    const before = StdTable.define('primary-drift-test')
      .primary('pk', 'sk')
      .build();
    const after = StdTable.define('primary-drift-test')
      .primary('pk', 'sk')
      .build();
    const schema = EntityESchema.make('Note', 'noteId', {
      notebook: Schema.String,
      status: Schema.String,
    }).build();
    const beforeTable = StdTable.make(before, {
      notes: before
        .entity(schema)
        .primary({ pk: ['notebook'] })
        .build(),
    });
    const afterTable = StdTable.make(after, {
      notes: after
        .entity(schema)
        .primary({ pk: ['status'] })
        .build(),
    });

    const deterministic = makeDeterministicContract(
      beforeTable.meta.logicalName,
    );
    const layer = contractLayer(
      beforeTable.meta.logicalName,
      deterministic.contract,
    );

    const outcome = await Effect.runPromise(
      Effect.gen(function* () {
        yield* beforeTable.entities.notes.insert({
          noteId: 'c1',
          notebook: 'news',
          status: 'open',
        });
        const [stored] = Array.from(
          yield* Stream.runCollect(StdTable.scan(afterTable)),
        );
        return yield* StdTable.drift(afterTable, stored!).pipe(Effect.result);
      }).pipe(Effect.provide(layer)),
    );

    expect(outcome).toMatchObject({
      _tag: 'Failure',
      failure: {
        reason: {
          _tag: 'PrimaryKeyDrift',
          entity: 'Note',
        },
      },
    });
    if (outcome._tag === 'Failure') {
      const reason = outcome.failure.reason;
      if (reason._tag === 'PrimaryKeyDrift')
        expect(reason.storedKey).not.toEqual(reason.currentKey);
    }
  });

  it('persists an equivalent Read migration while reindexing', async () => {
    const before = StdTable.define('migrated-drift-test')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const after = StdTable.define('migrated-drift-test')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const beforeSchema = EntityESchema.make('Note', 'noteId', {
      notebook: Schema.String,
      status: Schema.String,
    }).build();
    const afterSchema = EntityESchema.make('Note', 'noteId', {
      notebook: Schema.String,
      status: Schema.String,
    })
      .evolve('v2', { label: Schema.String }, (previous) => ({
        ...previous,
        label: 'migrated',
      }))
      .build();
    const beforeTable = StdTable.make(before, {
      notes: before
        .entity(beforeSchema)
        .primary({ pk: ['notebook'] })
        .build(),
    });
    const afterTable = StdTable.make(after, {
      notes: after
        .entity(afterSchema)
        .primary({ pk: ['notebook'] })
        .index('GSI1', 'byStatus', { pk: ['notebook'], sk: ['status'] })
        .build(),
    });

    const deterministic = makeDeterministicContract(
      beforeTable.meta.logicalName,
    );
    const layer = contractLayer(
      beforeTable.meta.logicalName,
      deterministic.contract,
    );

    await Effect.runPromise(
      Effect.gen(function* () {
        yield* beforeTable.entities.notes.insert({
          noteId: 'd1',
          notebook: 'news',
          status: 'open',
        });
        const [stored] = Array.from(
          yield* Stream.runCollect(StdTable.scan(afterTable)),
        );
        expect(stored!.data._v).toBe('v1');

        const { currentForm } = yield* StdTable.drift(afterTable, stored!);
        expect(currentForm.data).toMatchObject({
          _v: 'v2',
          label: 'migrated',
        });
        expect(currentForm.meta._u).toBe(stored!.meta._u);

        yield* StdTable.reindex(afterTable, currentForm);

        const [reindexed] = Array.from(
          yield* Stream.runCollect(StdTable.scan(afterTable)),
        );
        expect(reindexed!.data).toMatchObject({
          _v: 'v2',
          label: 'migrated',
        });
        expect(reindexed!.meta._u).toBe(stored!.meta._u);
      }).pipe(Effect.provide(layer)),
    );
  });

  it('fails with EntityNotFound for an item whose _e is not an entity of the table', async () => {
    const table = StdTable.make(
      StdTable.define('drift-unknown-test').primary('pk', 'sk').build(),
      {},
    );
    const deterministic = makeDeterministicContract(table.meta.logicalName);
    const layer = contractLayer(table.meta.logicalName, deterministic.contract);

    const outcome = await Effect.runPromise(
      StdTable.drift(table, {
        pk: 'x',
        sk: 'y',
        meta: { _e: 'Ghost', _u: '1', _d: false },
        data: { _v: 'v1' },
        keys: {},
      }).pipe(Effect.result, Effect.provide(layer)),
    );

    expect(outcome._tag).toBe('Failure');
    if (outcome._tag === 'Failure')
      expect(outcome.failure.reason._tag).toBe('EntityNotFound');
  });
});
