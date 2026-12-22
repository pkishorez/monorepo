import 'fake-indexeddb/auto';
import { Effect, Schema } from 'effect';
import { RpcTest } from 'effect/rpc';
import { it, expect } from 'vitest';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../../std-table/index.js';
import { IDB } from '../../idb/index.js';
import { Memory } from '../../memory/index.js';
import { StdTableRpc } from '../index.js';

const task = EntityESchema.make('Task', 'taskId', {
  title: Schema.String,
}).build();
const definition = () =>
  StdTable.define('tasks')
    .primary('pk', 'sk')
    .gsi('Title', 'TitlePK', 'TitleSK')
    .build();
const first = definition();
const before = StdTable.make(first, {
  tasks: first.entity(task).primary().build(),
});
const next = definition();
const after = StdTable.make(next, {
  tasks: next
    .entity(task)
    .primary()
    .index('Title', 'byTitle', { pk: ['title'], sk: ['taskId'] })
    .build(),
});

it('reindexes in the client and rejects downgrading persistent storage', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* RpcTest.makeClient(StdTableRpc.group);
        const binding = StdTableRpc.bind(before, {
          client,
          mode: 'persistent',
        });
        yield* before.entities.tasks
          .insert({ taskId: '1', title: 'First' })
          .pipe(Effect.provide(binding.layer));
        const indexed = StdTableRpc.bind(after, { client, mode: 'persistent' });
        const page = yield* after.entities.tasks
          .query('byTitle', { pk: { title: 'First' }, '>': { taskId: '' } })
          .pipe(Effect.provide(indexed.layer));
        expect(page.items).toHaveLength(1);
        const result = yield* Effect.result(
          StdTableRpc.bind(after, { client, mode: 'disposable' }).setup,
        );
        expect(result).toMatchObject({
          _tag: 'Failure',
          failure: { _tag: 'SetupRefused' },
        });
      }).pipe(
        Effect.provide(
          StdTableRpc.handlers(
            IDB.storage({
              database: IDB.database({ databaseName: crypto.randomUUID() }),
            }),
          ),
        ),
      ),
    ),
  ));

it('refuses another name or a wipe on a prepared host', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* RpcTest.makeClient(StdTableRpc.group);
        expect(
          yield* Effect.result(
            client['StdTable.HardDeleteAllItems']({
              name: 'elsewhere',
              snapshot: false,
            }),
          ),
        ).toMatchObject({ _tag: 'Failure' });
        expect(
          yield* Effect.result(
            client['StdTable.Wipe']({ name: 'tasks', expected: null }),
          ),
        ).toMatchObject({ _tag: 'Failure' });
      }).pipe(
        Effect.provide(
          StdTableRpc.handlers(
            StdTableRpc.prepared(before, Memory.bind(before)),
          ),
        ),
      ),
    ),
  ));

it('opens the same client-defined table from two connections without losing its first snapshot', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const database = IDB.database({ databaseName: crypto.randomUUID() });
      const connect = () =>
        Effect.scoped(
          Effect.gen(function* () {
            const client = yield* RpcTest.makeClient(StdTableRpc.group);
            yield* StdTableRpc.bind(before, { client, mode: 'persistent' })
              .setup;
          }).pipe(
            Effect.provide(StdTableRpc.handlers(IDB.storage({ database }))),
          ),
        );
      yield* Effect.all([connect(), connect()], { concurrency: 'unbounded' });
      const local = IDB.bind(before, { database, mode: 'persistent' });
      const stored = yield* StdTable.storedSnapshot(before).pipe(
        Effect.provide(local.layer),
      );
      expect(stored?.mode).toBe('persistent');
    }),
  ));
