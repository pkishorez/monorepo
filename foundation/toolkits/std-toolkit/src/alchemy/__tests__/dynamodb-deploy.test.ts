import { Effect, Layer, Redacted, Schema, Stream } from 'effect';
import { AWSEnvironment } from '@alchemy.run/aws';
import type { ProviderService } from 'alchemy/Provider';
import { describe, expect, it } from 'vitest';
import { DynamoDB as DynamoDBAdapter } from '../../db/dynamodb/index.js';
import { ensureDynamoTable } from '../../db/dynamodb/setup/index.js';
import { Migrations } from '../../db/migrations/index.js';
import { StdTable } from '../../db/std-table/table/index.js';
import {
  StdTableService,
  type StoredItem,
} from '../../db/std-table/shared/table-contract/index.js';
import {
  readStoredSnapshot,
  type StoredSnapshot,
  type TableMode,
} from '../../db/std-table/shared/table-snapshot/index.js';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';
import {
  TableCheck,
  TableCheckProvider,
  type TableCheckProps,
} from '../dynamodb/check.js';
import { setUpDeployedTable } from '../dynamodb/dynamodb.js';
import { versionsOf } from '../shared/input/index.js';

const endpoint = process.env.DYNAMODB_LOCAL_ENDPOINT;
const required = process.env.REQUIRE_DYNAMODB_LOCAL === 'true';

if (endpoint === undefined && required)
  throw new Error(
    'DYNAMODB_LOCAL_ENDPOINT is required when REQUIRE_DYNAMODB_LOCAL=true',
  );

interface Release {
  readonly taskV2?: boolean;
  readonly breaking?: boolean;
  readonly localIndexes?: readonly ('LSI1' | 'LSI2')[];
  readonly globalIndexes?: readonly (readonly [string, string, string])[];
}

const tasks = (release: Release = {}) => {
  let builder = StdTable.define('tasks').primary('pk', 'sk');
  for (const name of release.localIndexes ?? [])
    builder = builder.lsi(name, `${name}SK`);
  for (const [name, pk, sk] of release.globalIndexes ?? [])
    builder = builder.gsi(name, pk, sk);
  const table = builder.build();
  const v1 = EntityESchema.make('Task', 'taskId', {
    title: release.breaking
      ? (Schema.Finite as unknown as Schema.Codec<string, string>)
      : Schema.String,
  });
  const task = table
    .entity(
      release.taskV2
        ? v1
            .evolve('v2', { done: Schema.Boolean }, (task) => ({
              ...task,
              done: false,
            }))
            .build()
        : v1.build(),
    )
    .primary()
    .build();
  return StdTable.make(table, { tasks: task });
};

const withGSI1 = { globalIndexes: [['GSI1', 'GSI1PK', 'GSI1SK']] } as const;

const environment = Layer.succeed(
  AWSEnvironment,
  Effect.succeed({
    accountId: '000000000000',
    region: 'local',
    endpoint: endpoint ?? '',
    credentials: Effect.succeed({
      accessKeyId: Redacted.make('local'),
      secretAccessKey: Redacted.make('local'),
      sessionToken: undefined,
      region: 'local',
    }),
  }),
);

const provider = TableCheck.Provider.pipe(
  Effect.provide(TableCheckProvider()),
) as Effect.Effect<ProviderService<TableCheck>>;

interface Stage {
  check?: TableCheckProps;
  tableTouched: number;
}

const newStage = (): Stage => ({ tableTouched: 0 });

let tableNumber = 0;
const newTableName = () => `dynamodb-deploy-${process.pid}-${++tableNumber}`;

const database = DynamoDBAdapter.database({
  region: 'local',
  endpoint: endpoint ?? '',
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
});

type Code = Migrations['table'];

const alchemyTable = (code: Code, tableName: string) =>
  Effect.gen(function* () {
    yield* ensureDynamoTable(database.client, code.meta, tableName);
    const live = yield* DynamoDBAdapter.describeTable({ database, tableName });
    const { AttributeDefinitions, GlobalSecondaryIndexes = [] } =
      DynamoDBAdapter.getTableDefinition(code);
    for (const index of GlobalSecondaryIndexes) {
      if (
        live!.globalSecondaryIndexes.some(
          ({ name }) => name === index.IndexName,
        )
      )
        continue;
      yield* database.client.updateTable({
        TableName: tableName,
        AttributeDefinitions,
        GlobalSecondaryIndexUpdates: [{ Create: index }],
      } as never);
      yield* ensureDynamoTable(database.client, code.meta, tableName);
    }
  });

const deployMigrations = (
  stage: Stage,
  migrations: Migrations,
  options: {
    readonly tableName: string;
    readonly mode?: TableMode;
    readonly parts?: number;
    readonly stopAfterTable?: boolean;
  },
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const { tableName, mode = 'persistent', parts } = options;
      const versions = yield* versionsOf(migrations);
      const news: TableCheckProps = {
        tableName,
        mode,
        ...versions.at(-1)!,
        older: versions.slice(0, -1),
      };
      const olds = stage.check;
      yield* (yield* provider).reconcile({
        id: 'check',
        fqn: 'check',
        instanceId: 'check',
        news,
        olds,
        output: olds,
        session: undefined as never,
        bindings: [],
      });
      stage.check = news;
      stage.tableTouched++;
      yield* alchemyTable(migrations.table, tableName);
      if (options.stopAfterTable === true) return;
      yield* setUpDeployedTable(migrations, {
        tableName,
        mode,
        ...(parts === undefined ? {} : { parts }),
      });
    }).pipe(Effect.provide(environment)) as Effect.Effect<void, unknown>,
  );

const deploy = (
  stage: Stage,
  code: ReturnType<typeof tasks>,
  options: Parameters<typeof deployMigrations>[2],
) => deployMigrations(stage, Migrations.make(code), options);

const refusal = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected the deploy to be refused');
    },
    (cause: unknown) => cause as { readonly _tag: string; reason: string },
  );

const contract = (tableName: string) =>
  Effect.gen(function* () {
    return (yield* StdTableService('tasks')).contract;
  }).pipe(
    Effect.provide(DynamoDBAdapter.layer(tasks(), { database, tableName })),
  );

const storedItems = (tableName: string) =>
  Effect.runPromise(
    contract(tableName).pipe(Effect.flatMap(readStoredSnapshot)),
  );

const versions = (stored: StoredSnapshot) =>
  Object.fromEntries(
    [stored.snapshot, ...stored.versions]
      .filter((item) => item !== null)
      .map((item) => [item.sk, item.meta._u]),
  );

const rewrite = (
  tableName: string,
  sk: string,
  data: (data: StoredItem['data']) => StoredItem['data'],
) =>
  Effect.runPromise(
    contract(tableName).pipe(
      Effect.flatMap((table) =>
        readStoredSnapshot(table).pipe(
          Effect.flatMap((stored) => {
            const item = [stored.snapshot, ...stored.versions].find(
              (each) => each?.sk === sk,
            )!;
            return table.writeItem({
              item: { ...item, data: data(item.data) },
              condition: { kind: 'updated', value: item.meta._u },
            });
          }),
        ),
      ),
    ),
  );

const storedVersionIds = async (tableName: string) =>
  (await storedItems(tableName)).versions
    .filter((item) => !item.meta._d)
    .map(({ sk }) => sk);

const insertTask = (tableName: string) => {
  const code = tasks();
  return Effect.runPromise(
    code.entities.tasks
      .insert({ taskId: 't1', title: 'kept' })
      .pipe(
        Effect.provide(DynamoDBAdapter.layer(code, { database, tableName })),
      ),
  );
};

const countTasks = (tableName: string) =>
  Effect.runPromise(
    contract(tableName).pipe(
      Effect.flatMap((table) => table.scanItems({ limit: 100 })),
      Effect.map(
        ({ items }) => items.filter((item) => item.meta._e === 'Task').length,
      ),
    ),
  );

describe.skipIf(endpoint === undefined)('DynamoDB.setup at deploy', () => {
  it('records the first snapshot once the new table exists', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(), { tableName });
    const stored = await storedItems(tableName);
    expect(stored.snapshot?.data).toMatchObject({
      logicalName: 'tasks',
      mode: 'persistent',
    });
    expect(await storedVersionIds(tableName)).toContain('Task@v1');
  });

  it('writes nothing on an unchanged redeploy', async () => {
    const tableName = newTableName();
    await deploy(newStage(), tasks(), { tableName });
    const before = versions(await storedItems(tableName));
    await deploy(newStage(), tasks(), { tableName });
    expect(versions(await storedItems(tableName))).toEqual(before);
  });

  it('takes an unchanged redeploy on __snapshot alone, in both resources', async () => {
    const tableName = newTableName();
    await deploy(newStage(), tasks(), { tableName });
    await rewrite(tableName, 'Task@v1', () => ({ _v: 'v1', id: 7 }));
    await deploy(newStage(), tasks(), { tableName });

    await rewrite(tableName, 'single', (data) => ({ ...data, hash: null }));
    expect(
      await refusal(deploy(newStage(), tasks(), { tableName })),
    ).toMatchObject({
      _tag: 'SetupRefused',
      reason: 'unreadable',
    });
  });

  it('passes an additive change and writes only the new items, and __snapshot for its hash', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(), { tableName });
    const before = versions(await storedItems(tableName));
    const hash = (await storedItems(tableName)).snapshot?.data.hash;
    await deploy(stage, tasks({ taskV2: true }), { tableName });
    const stored = await storedItems(tableName);
    const after = versions(stored);
    const written = Object.keys(after).filter(
      (key) => after[key] !== before[key],
    );
    expect(written).toEqual([
      'single',
      ...Object.keys(after).filter((key) => before[key] === undefined),
    ]);
    expect(written.some((key) => key.endsWith('Task@v2'))).toBe(true);
    expect(stored.snapshot?.data.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.snapshot?.data.hash).not.toBe(hash);
  });

  it('refuses a breaking change before the table is touched, and keeps its rows', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(), { tableName });
    await insertTask(tableName);
    const before = await storedItems(tableName);
    const touched = stage.tableTouched;

    const refused = await refusal(
      deploy(stage, tasks({ breaking: true }), { tableName }),
    );
    expect(refused).toMatchObject({ _tag: 'SetupRefused', reason: 'breaking' });
    expect(stage.tableTouched).toBe(touched);
    expect(await storedItems(tableName)).toEqual(before);
    expect(await countTasks(tableName)).toBe(1);
  });

  it('refuses a breaking change with the Alchemy state lost, against the snapshot the table keeps', async () => {
    const tableName = newTableName();
    await deploy(newStage(), tasks(), { tableName });
    const refused = await refusal(
      deploy(newStage(), tasks({ breaking: true }), { tableName }),
    );
    expect(refused).toMatchObject({ _tag: 'SetupRefused', reason: 'breaking' });
  });

  it('passes adding a global secondary index', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(), { tableName });
    await deploy(stage, tasks(withGSI1), { tableName });
    expect((await storedItems(tableName)).snapshot?.data).toMatchObject({
      globalSecondaryIndexes: [{ name: 'GSI1', pk: 'GSI1PK', sk: 'GSI1SK' }],
    });
  });

  it.each([
    ['removing a global secondary index', withGSI1, {}],
    [
      'a new key on a global secondary index',
      withGSI1,
      { globalIndexes: [['GSI1', 'GSI1PK', 'OTHERSK']] },
    ],
    ['adding a local secondary index', {}, { localIndexes: ['LSI1'] }],
    [
      'removing a local secondary index',
      { localIndexes: ['LSI1'] },
      { localIndexes: [] },
    ],
  ] as const)('refuses %s', async (_, from, to) => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(from as Release), { tableName });
    const refused = await refusal(
      deploy(stage, tasks(to as Release), { tableName }),
    );
    expect(refused).toMatchObject({ reason: 'replaces-table' });
  });

  it('refuses a new order of the local secondary indexes, kept in __snapshot', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks({ localIndexes: ['LSI1', 'LSI2'] }), {
      tableName,
    });
    expect((await storedItems(tableName)).snapshot?.data).toMatchObject({
      localSecondaryIndexes: [{ name: 'LSI1' }, { name: 'LSI2' }],
    });
    const refused = await refusal(
      deploy(stage, tasks({ localIndexes: ['LSI2', 'LSI1'] }), {
        tableName,
      }),
    );
    expect(refused).toMatchObject({ reason: 'replaces-table' });
  });

  it('refuses a new order of the local secondary indexes when Alchemy lost its state', async () => {
    const tableName = newTableName();
    await deploy(newStage(), tasks({ localIndexes: ['LSI1', 'LSI2'] }), {
      tableName,
    });
    const stage = newStage();
    const refused = await refusal(
      deploy(stage, tasks({ localIndexes: ['LSI2', 'LSI1'] }), { tableName }),
    );
    expect(refused).toMatchObject({ reason: 'replaces-table' });
    expect(stage.tableTouched).toBe(0);
  });

  it('refuses a new physical name under the same resource', async () => {
    const stage = newStage();
    await deploy(stage, tasks(), { tableName: newTableName() });
    const refused = await refusal(
      deploy(stage, tasks(), { tableName: newTableName() }),
    );
    expect(refused).toMatchObject({ reason: 'renames-table' });
  });

  it('never wipes a disposable table, refusing the change instead', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(), { tableName, mode: 'disposable' });
    await insertTask(tableName);
    const refused = await refusal(
      deploy(stage, tasks({ breaking: true }), {
        tableName,
        mode: 'disposable',
      }),
    );
    expect(refused).toMatchObject({ reason: 'replaces-table' });
    expect(await countTasks(tableName)).toBe(1);
  });

  it('refuses a persistent table becoming disposable', async () => {
    const tableName = newTableName();
    const stage = newStage();
    await deploy(stage, tasks(), { tableName });
    const refused = await refusal(
      deploy(stage, tasks(), { tableName, mode: 'disposable' }),
    );
    expect(refused).toMatchObject({ reason: 'mode-change' });
  });

  it('keeps the rows of a table that had no snapshot', async () => {
    const tableName = newTableName();
    await Effect.runPromise(alchemyTable(tasks(), tableName));
    await insertTask(tableName);
    await deploy(newStage(), tasks(), { tableName });
    expect(await countTasks(tableName)).toBe(1);
    expect((await storedItems(tableName)).snapshot?.data).toMatchObject({
      mode: 'persistent',
    });
  });

  describe('a table that exists with no snapshot and no Alchemy state', () => {
    const existing = async (from: Release) => {
      const tableName = newTableName();
      await Effect.runPromise(alchemyTable(tasks(from), tableName));
      await insertTask(tableName);
      return tableName;
    };

    it.each([
      [
        'removing a local secondary index',
        { localIndexes: ['LSI1', 'LSI2'] },
        { localIndexes: ['LSI1'] },
      ],
      ['adding a local secondary index', {}, { localIndexes: ['LSI1'] }],
      [
        'a new key on a global secondary index',
        withGSI1,
        { globalIndexes: [['GSI1', 'GSI1PK', 'OTHERSK']] },
      ],
      ['removing a global secondary index', withGSI1, {}],
    ] as const)(
      'refuses %s against the live table, before Alchemy touches it',
      async (_, from, to) => {
        const tableName = await existing(from as Release);
        const stage = newStage();
        const refused = await refusal(
          deploy(stage, tasks(to as Release), { tableName }),
        );
        expect(refused).toMatchObject({ reason: 'replaces-table' });
        expect(stage.tableTouched).toBe(0);
        expect((await storedItems(tableName)).snapshot).toBeNull();
        expect(await countTasks(tableName)).toBe(1);
      },
    );

    it('passes adding a global secondary index', async () => {
      const tableName = await existing({});
      await deploy(newStage(), tasks(withGSI1), { tableName });
      expect(await countTasks(tableName)).toBe(1);
      expect((await storedItems(tableName)).snapshot?.data).toMatchObject({
        globalSecondaryIndexes: [{ name: 'GSI1', pk: 'GSI1PK', sk: 'GSI1SK' }],
      });
    });

    it('passes local secondary indexes DescribeTable lists in an order of its own', async () => {
      const release = { localIndexes: ['LSI1', 'LSI2'] } as const;
      const tableName = await existing(release);
      await deploy(newStage(), tasks(release), { tableName });
      expect((await storedItems(tableName)).snapshot?.data).toMatchObject({
        localSecondaryIndexes: [{ name: 'LSI1' }, { name: 'LSI2' }],
      });
    });
  });

  describe('a table with an older version', () => {
    const first = tasks();
    const next = () => {
      const table = StdTable.define('tasks', 'v2')
        .primary('pk', 'sk')
        .gsi('GSI1', 'GSI1PK', 'GSI1SK')
        .build();
      const App = StdTable.make(table, {
        todos: table
          .entity(
            EntityESchema.make('Todo', 'id', { text: Schema.String }).build(),
          )
          .primary()
          .index('GSI1', 'byText', { pk: ['text'] })
          .build(),
      });
      return {
        App,
        migrations: Migrations.make(App, {
          v1: async () => ({
            default: Migrations.step(first, App, {
              tasks: ({ value }) => ({
                todos: { id: value.taskId, text: value.title },
              }),
            }),
          }),
        }),
      };
    };

    it('moves every row in parallel parts, onto an index the deploy adds', async () => {
      const tableName = newTableName();
      const stage = newStage();
      await deploy(stage, first, { tableName });
      const v1Layer = DynamoDBAdapter.layer(first, { database, tableName });
      await Effect.runPromise(
        Effect.forEach(
          Array.from({ length: 450 }, (_, at) => at),
          (at) =>
            first.entities.tasks.insert({ taskId: `t${at}`, title: `T${at}` }),
          { concurrency: 20, discard: true },
        ).pipe(Effect.provide(v1Layer)),
      );
      const { App, migrations } = next();
      await deployMigrations(stage, migrations, { tableName, parts: 4 });
      const layer = DynamoDBAdapter.layer(App, { database, tableName });
      const rows = await Effect.runPromise(
        Stream.runCollect(StdTable.scan(App)).pipe(Effect.provide(layer)),
      );
      expect(rows).toHaveLength(450);
      const byText = await Effect.runPromise(
        App.entities.todos
          .query('byText', { pk: { text: 'T7' }, '>=': null })
          .pipe(Effect.provide(layer)),
      );
      expect(byText.items.map(({ value }) => value.id)).toEqual(['t7']);
      const old = await Effect.runPromise(
        first.entities.tasks
          .get({ taskId: 't7' })
          .pipe(Effect.provide(v1Layer)),
      );
      expect(old?.value.title).toBe('T7');
    });

    it('is refused before the table is touched when no step is left for it', async () => {
      const tableName = newTableName();
      const stage = newStage();
      await deploy(stage, first, { tableName });
      const touched = stage.tableTouched;
      const refused = await refusal(
        deployMigrations(stage, Migrations.make(next().App, {}), { tableName }),
      );
      expect(refused).toMatchObject({ reason: 'unsupported-version' });
      expect(stage.tableTouched).toBe(touched);
    });
  });

  describe('a deploy stopped between the table and the record', () => {
    it('records on the next deploy, from the older snapshot', async () => {
      const tableName = newTableName();
      const stage = newStage();
      await deploy(stage, tasks(), { tableName });
      await deploy(stage, tasks({ taskV2: true }), {
        tableName,
        stopAfterTable: true,
      });
      expect(await storedVersionIds(tableName)).not.toContain('Task@v2');
      await deploy(stage, tasks({ taskV2: true }), { tableName });
      expect(await storedVersionIds(tableName)).toContain('Task@v2');
    });

    it('still refuses a change breaking the older snapshot', async () => {
      const tableName = newTableName();
      const stage = newStage();
      await deploy(stage, tasks(), { tableName });
      await deploy(stage, tasks({ taskV2: true }), {
        tableName,
        stopAfterTable: true,
      });
      const refused = await refusal(
        deploy(stage, tasks({ breaking: true }), { tableName }),
      );
      expect(refused).toMatchObject({ reason: 'breaking' });
    });

    it('refuses undoing an index the table took but the snapshot never recorded', async () => {
      const tableName = newTableName();
      const stage = newStage();
      await deploy(stage, tasks(), { tableName });
      await deploy(stage, tasks(withGSI1), {
        tableName,
        stopAfterTable: true,
      });
      const refused = await refusal(deploy(stage, tasks(), { tableName }));
      expect(refused).toMatchObject({ reason: 'replaces-table' });
    });
  });
});
