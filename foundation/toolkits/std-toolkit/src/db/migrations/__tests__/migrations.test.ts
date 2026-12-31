import 'fake-indexeddb/auto';
import { Clock, Effect, Exit, Layer, Schema, Stream } from 'effect';
import { RpcTest } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../eschema/index.js';
import { DynamoDB } from '../../dynamodb/index.js';
import { IDB } from '../../idb/index.js';
import { StdTableRpc } from '../../rpc/index.js';
import { SQLite } from '../../sqlite/index.js';
import { openSQLiteTable } from '../../sqlite/setup/index.js';
import { NodeSQLite } from '../../sqlite/drivers/node/index.js';
import {
  StdTable,
  StdTableService,
  type StdTableContract,
} from '../../std-table/index.js';
import {
  MigrationFailed,
  Migrations,
  SetupRefused,
  type TableMode,
} from '../public.js';
import { setUpTable } from '../index.js';
import { asOnlyRun } from '../run/index.js';
import { liveVersion, recordFirstVersion } from '../shared/versions/index.js';
import { first, second, third, toV2, V1, V2, V3 } from './tables.js';

type AnyTable = typeof V1 | typeof V2 | typeof V3;

interface Opened {
  readonly setup: (
    migrations: Migrations,
    mode?: TableMode,
  ) => Effect.Effect<void, unknown>;
  readonly layer: (
    table: AnyTable,
  ) => Layer.Layer<StdTableService<string>, unknown>;
}

const local = {
  region: 'local',
  endpoint: process.env.DYNAMODB_LOCAL_ENDPOINT ?? '',
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
};

let tableNumber = 0;

const erase = (layer: unknown) => layer as ReturnType<Opened['layer']>;

const adapters: Readonly<Record<string, () => Opened>> = {
  SQLite: () => {
    const at = {
      database: NodeSQLite.database({ path: ':memory:' }),
      tableName: 'app',
    };
    return {
      setup: (migrations, mode = 'persistent') =>
        SQLite.setup(migrations, { ...at, mode }),
      layer: (table) => erase(SQLite.layer(table, at)),
    };
  },
  IndexedDB: () => {
    const at = {
      database: IDB.database({ name: crypto.randomUUID() }),
      tableName: 'app',
    };
    return {
      setup: (migrations, mode = 'persistent') =>
        IDB.setup(migrations, { ...at, mode }),
      layer: (table) => erase(IDB.layer(table, at)),
    };
  },
  'RPC over IndexedDB': () => {
    const host = StdTableRpc.handlers(
      IDB.storage({ database: IDB.database({ name: crypto.randomUUID() }) }),
    );
    return {
      setup: (migrations, mode = 'persistent') =>
        Effect.scoped(
          Effect.flatMap(RpcTest.makeClient(StdTableRpc.group), (client) =>
            StdTableRpc.setup(migrations, { client, tableName: 'app', mode }),
          ),
        ).pipe(Effect.provide(host)),
      layer: (table) =>
        erase(
          Layer.unwrap(
            Effect.map(RpcTest.makeClient(StdTableRpc.group), (client) =>
              StdTableRpc.layer(table, { client, tableName: 'app' }),
            ),
          ).pipe(Layer.provide(host)),
        ),
    };
  },
  ...(process.env.DYNAMODB_LOCAL_ENDPOINT === undefined
    ? {}
    : {
        DynamoDB: () => {
          const database = DynamoDB.database(local);
          const tableName = `migrations-${process.pid}-${++tableNumber}`;
          return {
            setup: (migrations, mode = 'persistent') =>
              DynamoDB.setup(migrations, {
                database,
                tableName,
                mode,
                parts: 3,
              }),
            layer: (table) =>
              erase(DynamoDB.layer(table, { database, tableName })),
          };
        },
      }),
};

const run = <A>(
  { layer }: Opened,
  table: AnyTable,
  effect: Effect.Effect<A, unknown, any>,
) =>
  Effect.runPromise(
    effect.pipe(Effect.provide(layer(table))) as Effect.Effect<A, unknown>,
  );

const setUp = ({ setup }: Opened, ...args: Parameters<Opened['setup']>) =>
  Effect.runPromise(setup(...args));

const failureOf = async (
  { setup }: Opened,
  ...args: Parameters<Opened['setup']>
): Promise<unknown> => {
  const result = await Effect.runPromise(Effect.result(setup(...args)));
  return result._tag === 'Failure' ? result.failure : undefined;
};

const stored = (opened: Opened) =>
  run(
    opened,
    V1,
    Effect.gen(function* () {
      const { contract } = yield* StdTableService('app');
      const { items } = yield* contract.scanItems({ limit: 10_000 });
      const counts: Record<string, number> = {};
      for (const { meta } of items)
        if (!/__snapshot|__migration/.test(meta._e))
          counts[meta._e] = (counts[meta._e] ?? 0) + 1;
      return counts;
    }),
  );

const fill = (opened: Opened, count = 4) =>
  run(
    opened,
    V1,
    Effect.gen(function* () {
      for (let at = 0; at < count; at++)
        yield* V1.entities.users.insert({
          userId: `u${at}`,
          name: `User ${at}`,
          department: at % 2 === 0 ? 'Sales' : 'Ops',
        });
      yield* V1.entities.notes.insert({ noteId: 'n1', body: 'kept' });
      yield* V1.entities.notes.insert({ noteId: 'n2', body: 'deleted' });
      yield* V1.entities.notes.delete({ noteId: 'n2' });
      yield* V1.entities.logs.insert({ logId: 'l1', line: 'old' });
      yield* V1.entities.settings.set({ theme: 'dark' });
    }),
  );

const valuesOf = (rows: Iterable<{ readonly value: unknown }>) =>
  [...rows].map(({ value }) => value);

describe.each(Object.entries(adapters))('migrations on %s', (_, open) => {
  it('moves rows to the next version, keeps the old one, and leaves v1 code its rows', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    await setUp(opened, second);

    const sales = await run(
      opened,
      V2,
      V2.entities.users.query('byDepartment', {
        pk: { departmentId: 'sales' },
        '>=': null,
      }),
    );
    expect(valuesOf(sales.items)).toEqual([
      { userId: 'u0', fullName: 'User 0', departmentId: 'sales' },
      { userId: 'u2', fullName: 'User 2', departmentId: 'sales' },
    ]);
    const settings = await run(opened, V2, V2.entities.settings.get());
    expect(settings.value.theme).toBe('dark');
    expect(await stored(opened)).toEqual({
      User: 4,
      Note: 2,
      Log: 1,
      Settings: 1,
      '__v2#User': 4,
      '__v2#Department': 2,
      '__v2#Note': 2,
      '__v2#Settings': 1,
    });
    const old = await run(opened, V1, Stream.runCollect(StdTable.scan(V1)));
    expect(new Set([...old].map(({ meta }) => meta._e))).toEqual(
      new Set(['User', 'Note', 'Log', 'Settings']),
    );
  });

  it('carries a kept row with its own `_u`, deleted ones too', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    const read = (table: typeof V1 | typeof V2) =>
      run(
        opened,
        table,
        Effect.gen(function* () {
          const { contract } = yield* StdTableService(table.meta.logicalName);
          const { items } = yield* contract.scanItems({ limit: 1000 });
          return items
            .filter(({ meta }) => meta._e === 'Note')
            .map(({ sk, meta }) => [sk, meta._u, meta._d])
            .sort();
        }) as Effect.Effect<unknown[], unknown, any>,
      );
    const before = await read(V1);
    await setUp(opened, second);
    expect(before).toHaveLength(2);
    expect(await read(V2)).toEqual(before);
  });

  it('goes through every step from v1 to v3, and keeps nothing of the one between', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    await setUp(opened, third);
    expect(await stored(opened)).toEqual({
      User: 4,
      Note: 2,
      Log: 1,
      Settings: 1,
      '__v3#Person': 4,
      '__v3#Note': 2,
      '__v3#Settings': 1,
    });
    const person = await run(
      opened,
      V3,
      V3.entities.people.get({ personId: 'u3' }),
    );
    expect(person?.value.fullName).toBe('User 3');
  });

  it('deletes the version before the live one when the next migration runs', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    await setUp(opened, second);
    await setUp(opened, third);
    expect(Object.keys(await stored(opened)).sort()).toEqual([
      '__v2#Department',
      '__v2#Note',
      '__v2#Settings',
      '__v2#User',
      '__v3#Note',
      '__v3#Person',
      '__v3#Settings',
    ]);
  });

  it('does nothing the second time, and starts an empty table on its latest version', async () => {
    const opened = open();
    await setUp(opened, third);
    await run(
      opened,
      V3,
      V3.entities.people.insert({ personId: 'p', fullName: 'New' }),
    );
    const before = await stored(opened);
    await setUp(opened, third);
    expect(await stored(opened)).toEqual(before);
    expect(before).toEqual({ '__v3#Person': 1 });
  });

  it('stays on the live version when a row fails, and moves everything the next time', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened, 30);
    const failing = Migrations.make(V2, {
      v1: async () => ({
        default: Migrations.step(V1, V2, {
          users: ({ value }) => {
            if (value.userId === 'u7' || value.userId === 'u8')
              throw new Error(`cannot move ${value.userId}`);
            return {
              users: {
                userId: value.userId,
                fullName: value.name,
                departmentId: 'x',
              },
            };
          },
          notes: 'keep',
          logs: 'drop',
          settings: 'keep',
        }),
      }),
    });
    const failure = await failureOf(opened, failing);
    expect(failure).toBeInstanceOf(MigrationFailed);
    expect(failure).toMatchObject({ from: 1, to: 2, failed: 2 });
    expect((failure as MigrationFailed).errors.join()).toMatch(
      /cannot move u7|cannot move u8/,
    );
    await expect(
      run(opened, V2, V2.entities.users.get({ userId: 'u1' })),
    ).rejects.toThrow();
    const kept = await run(opened, V1, V1.entities.users.get({ userId: 'u7' }));
    expect(kept?.value.name).toBe('User 7');

    await setUp(opened, second);
    const moved = await run(
      opened,
      V2,
      V2.entities.users.get({ userId: 'u7' }),
    );
    expect(moved?.value).toEqual({
      userId: 'u7',
      fullName: 'User 7',
      departmentId: 'ops',
    });
  });

  it('fails when two rows make one new row with other values', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    const clashing = Migrations.make(V2, {
      v1: async () => ({
        default: Migrations.step(V1, V2, {
          users: ({ value }) => ({
            departments: { departmentId: 'all', name: value.name },
          }),
          notes: 'drop',
          logs: 'drop',
          settings: 'drop',
        }),
      }),
    });
    expect(await failureOf(opened, clashing)).toMatchObject({
      _tag: 'MigrationFailed',
      failed: 3,
    });
  });

  it('lets a mapping read the old version, and never write it', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    const reading = Migrations.make(V2, {
      v1: async () => ({
        default: Migrations.step(V1, V2, {
          users: ({ value }) =>
            Effect.gen(function* () {
              const all = yield* Stream.runCollect(StdTable.scan(V1));
              const items = [...all].filter(
                ({ meta, data }) =>
                  meta._e === 'User' && data.department === value.department,
              );
              return {
                departments: {
                  departmentId: value.department,
                  name: `${value.department} ${items.length}`,
                },
              };
            }),
          notes: 'drop',
          logs: 'drop',
          settings: 'drop',
        }),
      }),
    });
    await setUp(opened, reading);
    const sales = await run(
      opened,
      V2,
      V2.entities.departments.get({ departmentId: 'Sales' }),
    );
    expect(sales?.value.name).toBe('Sales 2');

    const writing = open();
    await setUp(writing, first);
    await fill(writing);
    const failure = await failureOf(
      writing,
      Migrations.make(V2, {
        v1: async () => ({
          default: Migrations.step(V1, V2, {
            users: () =>
              Effect.as(
                V1.entities.logs.insert({ logId: 'l2', line: 'no' }),
                {},
              ),
            notes: 'drop',
            logs: 'drop',
            settings: 'drop',
          }),
        }),
      }),
    );
    expect(failure).toMatchObject({ _tag: 'MigrationFailed', failed: 4 });
  });

  it('fails a mapping that queries a global index, which may miss rows', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    const failure = await failureOf(
      opened,
      Migrations.make(V2, {
        v1: async () => ({
          default: Migrations.step(V1, V2, {
            users: ({ value }) =>
              Effect.as(
                V1.entities.users.query('byDepartment', {
                  pk: { department: value.department },
                  '>=': null,
                }),
                {},
              ),
            notes: 'drop',
            logs: 'drop',
            settings: 'drop',
          }),
        }),
      }),
    );
    expect(failure).toMatchObject({ _tag: 'MigrationFailed', failed: 4 });
  });

  it('refuses a newer table, and one too old for the steps that are left', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    const before = await stored(opened);
    expect(await failureOf(opened, Migrations.make(V2, {}))).toMatchObject({
      _tag: 'SetupRefused',
      reason: 'unsupported-version',
    });
    expect(await stored(opened)).toEqual(before);

    await setUp(opened, second);
    expect(await failureOf(opened, first)).toMatchObject({
      _tag: 'SetupRefused',
      reason: 'newer-version',
    });
  });

  it('fails a layer of a later version before setup, instead of looking empty', async () => {
    const opened = open();
    await setUp(opened, first);
    await expect(
      run(opened, V2, V2.entities.users.get({ userId: 'u1' })),
    ).rejects.toThrow();
  });

  it('refuses to run while another migration is alive, and takes over one that stopped', async () => {
    const opened = open();
    await setUp(opened, first);
    await fill(opened);
    const startRun = (on: Opened, millisAgo: number) =>
      run(
        on,
        V1,
        Effect.gen(function* () {
          const { contract } = yield* StdTableService('app');
          const now = yield* Clock.currentTimeMillis;
          const clock = {
            currentTimeMillisUnsafe: () => now - millisAgo,
            currentTimeMillis: Effect.succeed(now - millisAgo),
          };
          yield* asOnlyRun(
            {
              ...contract,
              writeItem: (put) =>
                put.item.data.status === 'running'
                  ? contract.writeItem(put)
                  : Effect.void,
            } satisfies StdTableContract,
            { name: 'app', from: 1, to: 2 },
            () => Effect.void,
          ).pipe(
            Effect.updateService(Clock.Clock, (real) =>
              Object.assign(Object.create(real) as Clock.Clock, clock),
            ),
          );
        }),
      );
    await startRun(opened, 5_000);
    expect(await failureOf(opened, second)).toMatchObject({
      _tag: 'SetupRefused',
      reason: 'already-running',
    });

    const stopped = open();
    await setUp(stopped, first);
    await fill(stopped);
    await startRun(stopped, 5 * 60_000);
    await setUp(stopped, second);
    expect((await stored(stopped))['__v2#User']).toBe(4);
  });
});

const clockAt = (at: { millis: number }) =>
  Effect.updateService(Clock.Clock, (real) =>
    Object.assign(Object.create(real) as Clock.Clock, {
      currentTimeMillisUnsafe: () => at.millis,
      currentTimeMillis: Effect.sync(() => at.millis),
    }),
  );

const contractOf = (opened: Opened) =>
  run(
    opened,
    V1,
    Effect.map(StdTableService('app'), ({ contract }) => contract),
  );

describe('a migration another one overtook', () => {
  it('does nothing when the table moved on before it started', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, first);
    await fill(opened);
    await setUp(opened, second);
    const before = await stored(opened);
    const contract = await contractOf(opened);
    let worked = false;
    const result = await Effect.runPromise(
      Effect.result(
        asOnlyRun(contract, { name: 'app', from: 1, to: 2 }, () =>
          Effect.sync(() => void (worked = true)),
        ),
      ),
    );
    expect(result).toMatchObject({ failure: { reason: 'already-running' } });
    expect(worked).toBe(false);
    expect(await stored(opened)).toEqual(before);
  });

  it('writes and deletes nothing once it stood still too long', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, first);
    await fill(opened);
    const before = await stored(opened);
    const contract = await contractOf(opened);
    const at = { millis: Date.now() };
    const key = (await Effect.runPromise(contract.scanItems({ limit: 1000 })))
      .items[0]!;
    const result = await Effect.runPromise(
      Effect.result(
        asOnlyRun(contract, { name: 'app', from: 1, to: 2 }, ({ holding }) =>
          Effect.gen(function* () {
            const held = holding(contract);
            at.millis += 50_000;
            yield* held.transactWriteItems([
              { kind: 'delete', key: { pk: key.pk, sk: key.sk } },
            ]);
          }),
        ).pipe(clockAt(at)),
      ),
    );
    expect(String((result as { failure: unknown }).failure)).toMatch(
      /OperationFailure/,
    );
    expect(await stored(opened)).toEqual(before);
  });

  it('never records an older version over the one the table is on', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, third);
    const contract = await contractOf(opened);
    const result = await Effect.runPromise(
      Effect.result(recordFirstVersion(contract, { name: 'app', version: 2 })),
    );
    expect(result).toMatchObject({ failure: { reason: 'already-running' } });
    expect(await Effect.runPromise(liveVersion(contract))).toBe(3);
  });

  it('never hides the rows of a first version set up at the same moment', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, first);
    await fill(opened);
    const contract = await contractOf(opened);
    const result = await Effect.runPromise(
      Effect.result(recordFirstVersion(contract, { name: 'app', version: 2 })),
    );
    expect(result).toMatchObject({ failure: { reason: 'already-running' } });
    expect(await Effect.runPromise(liveVersion(contract))).toBe(1);
  });

  it('never wipes rows whose first setup stopped before it recorded their mode', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, first);
    await fill(opened);
    const contract = await contractOf(opened);
    const rows = await Effect.runPromise(contract.scanItems({ limit: 1000 }));
    const { pk, sk } = rows.items.find(({ meta }) => meta._e === '__snapshot')!;
    await Effect.runPromise(contract.hardDeleteItem({ pk, sk }));
    const before = await stored(opened);
    expect(
      await Effect.runPromise(
        Effect.result(opened.setup(second, 'disposable')),
      ),
    ).toMatchObject({ failure: { reason: 'mode-change' } });
    expect(await stored(opened)).toEqual(before);
  });

  it('never wipes a disposable table made persistent as it looks', async () => {
    const at = {
      database: NodeSQLite.database({ path: ':memory:' }),
      tableName: 'app',
    };
    const opened: Opened = {
      setup: (migrations, mode = 'persistent') =>
        SQLite.setup(migrations, { ...at, mode }),
      layer: (table) => erase(SQLite.layer(table, at)),
    };
    await setUp(opened, first, 'disposable');
    await fill(opened);
    const before = await stored(opened);
    const physical = await Effect.runPromise(
      openSQLiteTable(at.database, V2.meta, at.tableName),
    );
    let reads = 0;
    const racing = {
      ...physical,
      snapshot: {
        ...physical.snapshot,
        getItem: (...args: Parameters<StdTableContract['getItem']>) =>
          Effect.tap(physical.snapshot.getItem(...args), () =>
            ++reads === 2
              ? Effect.orDie(opened.setup(first, 'persistent'))
              : Effect.void,
          ),
      },
    };
    const result = await Effect.runPromise(
      Effect.result(setUpTable(second, racing, { mode: 'disposable' })),
    );
    expect(reads).toBeGreaterThanOrEqual(2);
    expect(result._tag).toBe('Failure');
    expect(await stored(opened)).toEqual(before);
  });
});

describe('a reindex', () => {
  const tableWith = (hasIndex: boolean) => {
    const definition = StdTable.define('app')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const primary = definition
      .entity(
        EntityESchema.make('Task', 'taskId', { title: Schema.String })
          .evolve('v2', { done: Schema.Boolean }, (old) => ({
            ...old,
            done: false,
          }))
          .build(),
      )
      .primary();
    return StdTable.make(definition, {
      tasks: (hasIndex
        ? primary.index('GSI1', 'byTitle', { pk: ['title'], sk: ['taskId'] })
        : primary
      ).build(),
    });
  };
  const before = tableWith(false);
  const after = tableWith(true);

  const prepared = async () => {
    const at = {
      database: NodeSQLite.database({ path: ':memory:' }),
      tableName: 'app',
    };
    await Effect.runPromise(
      SQLite.setup(Migrations.make(before), { ...at, mode: 'persistent' }),
    );
    await Effect.runPromise(
      before.entities.tasks
        .insert({ taskId: 't', title: 'Write', done: true })
        .pipe(Effect.provide(SQLite.layer(before, at))),
    );
    await Effect.runPromise(
      at.database.run(
        `UPDATE app SET _v = 'v1', data = '{"_v":"v1","taskId":"t","title":"Write"}' WHERE _e = 'Task'`,
      ),
    );
    return at;
  };

  const row = (at: Awaited<ReturnType<typeof prepared>>) =>
    Effect.runPromise(
      at.database.all(`SELECT data, GSI1PK FROM app WHERE _e = 'Task'`),
    );

  it('writes only the keys, so older code still reads the row', async () => {
    const at = await prepared();
    await Effect.runPromise(
      SQLite.setup(Migrations.make(after), { ...at, mode: 'persistent' }),
    );
    const [found] = await row(at);
    expect(JSON.parse(String(found?.data))._v).toBe('v1');
    expect(found?.GSI1PK).toContain('Write');
  });

  it('runs on a table whose rows came with no snapshot', async () => {
    const at = await prepared();
    await Effect.runPromise(
      at.database.run(`DELETE FROM app WHERE substr(_e, 1, 10) = '__snapshot'`),
    );
    await Effect.runPromise(
      SQLite.setup(Migrations.make(after), { ...at, mode: 'persistent' }),
    );
    expect((await row(at))[0]?.GSI1PK).toContain('Write');
  });
});

describe('a disposable table on another version', () => {
  it.each(['SQLite', 'IndexedDB', 'RPC over IndexedDB'])(
    'is emptied on %s, whether the table is older or newer',
    async (name) => {
      const opened = adapters[name]!();
      await setUp(opened, first, 'disposable');
      await fill(opened);
      await setUp(opened, second, 'disposable');
      expect(await stored(opened)).toEqual({});
      await run(
        opened,
        V2,
        V2.entities.users.insert({
          userId: 'u',
          fullName: 'U',
          departmentId: 'd',
        }),
      );
      await setUp(opened, first, 'disposable');
      expect(await stored(opened)).toEqual({});
      await fill(opened, 1);
      expect((await stored(opened)).User).toBe(1);
    },
  );

  it('is never emptied when what is stored was persistent', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, first);
    await fill(opened);
    const before = await stored(opened);
    const failure = await failureOf(opened, second, 'disposable');
    expect(failure).toBeInstanceOf(SetupRefused);
    expect(failure).toMatchObject({ reason: 'mode-change' });
    expect(await stored(opened)).toEqual(before);
  });
});

describe('Migrations.make', () => {
  it('fails when a step ends on another table than the next one starts from', async () => {
    const opened = adapters.SQLite!();
    await setUp(opened, first);
    await fill(opened);
    const two = StdTable.define('app', 'v2')
      .primary('pk', 'sk')
      .gsi('GSI1', 'GSI1PK', 'GSI1SK')
      .build();
    const other = StdTable.make(two, {});
    const migrations = Migrations.make(V2, {
      v1: async () => ({
        default: Migrations.step(V1, other, {
          users: 'drop',
          notes: 'drop',
          logs: 'drop',
          settings: 'drop',
        }),
      }),
    });
    const exit = await Effect.runPromiseExit(opened.setup(migrations));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(await stored(opened)).not.toHaveProperty('__v2#User');
  });

  it('refuses a later version without an index the older one has', () => {
    const table = StdTable.define('app', 'v2').primary('pk', 'sk').build();
    expect(() =>
      Migrations.step(V1, StdTable.make(table, {}), {
        users: 'drop',
        notes: 'drop',
        logs: 'drop',
        settings: 'drop',
      }),
    ).toThrow(/must also declare "GSI1"/);
    expect(toV2.to).toBe(V2);
  });
});
