import { Migrations } from '../../migrations/index.js';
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
        yield* StdTableRpc.setup(Migrations.make(before), {
          client,
          tableName: 'tasks',
          mode: 'persistent',
        });
        yield* before.entities.tasks
          .insert({ taskId: '1', title: 'First' })
          .pipe(
            Effect.provide(
              StdTableRpc.layer(before, { client, tableName: 'tasks' }),
            ),
          );
        yield* StdTableRpc.setup(Migrations.make(after), {
          client,
          tableName: 'tasks',
          mode: 'persistent',
        });
        const page = yield* after.entities.tasks
          .query('byTitle', { pk: { title: 'First' }, '>': { taskId: '' } })
          .pipe(
            Effect.provide(
              StdTableRpc.layer(after, { client, tableName: 'tasks' }),
            ),
          );
        expect(page.items).toHaveLength(1);
        const result = yield* Effect.result(
          StdTableRpc.setup(Migrations.make(after), {
            client,
            tableName: 'tasks',
            mode: 'disposable',
          }),
        );
        expect(result).toMatchObject({
          _tag: 'Failure',
          failure: { _tag: 'SetupRefused' },
        });
      }).pipe(
        Effect.provide(
          StdTableRpc.handlers(
            IDB.storage({
              database: IDB.database({ name: crypto.randomUUID() }),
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
            StdTableRpc.prepared(before, Memory.layer(before)),
          ),
        ),
      ),
    ),
  ));

it('opens the same client-defined table from two connections without losing its first snapshot', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const database = IDB.database({ name: crypto.randomUUID() });
      const connect = () =>
        Effect.scoped(
          Effect.gen(function* () {
            const client = yield* RpcTest.makeClient(StdTableRpc.group);
            yield* StdTableRpc.setup(Migrations.make(before), {
              client,
              tableName: 'tasks',
              mode: 'persistent',
            });
          }).pipe(
            Effect.provide(StdTableRpc.handlers(IDB.storage({ database }))),
          ),
        );
      yield* Effect.all([connect(), connect()], { concurrency: 'unbounded' });
      const stored = yield* StdTable.storedSnapshot(before).pipe(
        Effect.provide(IDB.layer(before, { database, tableName: 'tasks' })),
      );
      expect(stored?.mode).toBe('persistent');
    }),
  ));
