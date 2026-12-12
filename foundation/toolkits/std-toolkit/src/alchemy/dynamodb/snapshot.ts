import { Effect, Option, Redacted } from 'effect';
import { isResolved, Resource, type Input } from 'alchemy';
import * as Provider from 'alchemy/Provider';
import {
  DynamoDB as DynamoDBAdapter,
  type DynamoDBConfig,
  type DynamoIndexKeys,
  type DynamoTableKeys,
} from '../../db/dynamodb/index.js';
import { StdTableService } from '../../db/index.js';
import {
  checkTableSnapshot,
  decodeStoredSnapshot,
  planTableSnapshot,
  readForCheck,
  SetupRefused,
  type StoredSnapshot,
  type TableMode,
} from '../../db/index.js';
import { TableSnapshot } from '../../snapshot/index.js';
import type { Providers } from '../shared/collection/index.js';

export interface TableSnapshotProps {
  readonly tableName: string;
  readonly mode: TableMode;
  readonly snapshot: unknown;
  readonly localIndexOrder: readonly string[];
}

export type SnapshotCheck = Resource<
  'StdToolkit.DynamoDB.SnapshotCheck',
  TableSnapshotProps,
  TableSnapshotProps,
  never,
  Providers
>;

export const SnapshotCheck = Resource<SnapshotCheck>(
  'StdToolkit.DynamoDB.SnapshotCheck',
);

export type SnapshotRecord = Resource<
  'StdToolkit.DynamoDB.SnapshotRecord',
  TableSnapshotProps,
  TableSnapshotProps,
  never,
  Providers
>;

export const SnapshotRecord = Resource<SnapshotRecord>(
  'StdToolkit.DynamoDB.SnapshotRecord',
);

interface Layout {
  readonly topology: TableSnapshot['topology'];
  readonly localIndexOrder: readonly string[] | undefined;
}

const same = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);

const replacesTable = (previous: Layout, current: Layout) =>
  !same(previous.topology.primary, current.topology.primary) ||
  !same(
    previous.topology.localSecondaryIndexes,
    current.topology.localSecondaryIndexes,
  ) ||
  (previous.localIndexOrder !== undefined &&
    !same(previous.localIndexOrder, current.localIndexOrder)) ||
  previous.topology.globalSecondaryIndexes.some(
    (index) =>
      !current.topology.globalSecondaryIndexes.some((next) =>
        same(index, next),
      ),
  );

const byName = (indexes: readonly DynamoIndexKeys[]) =>
  indexes
    .map(({ name, pk, sk }) => ({ name, pk, sk }))
    .sort((left, right) =>
      left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
    );

const liveLayout = (keys: DynamoTableKeys): Layout => ({
  topology: {
    primary: { pk: keys.primary.pk, sk: keys.primary.sk },
    localSecondaryIndexes: byName(keys.localSecondaryIndexes),
    globalSecondaryIndexes: byName(keys.globalSecondaryIndexes),
  },
  localIndexOrder: undefined,
});

const layoutOf = (props: TableSnapshotProps) =>
  TableSnapshot.parse(props.snapshot).pipe(
    Effect.map((snapshot): Layout => ({
      topology: snapshot.topology,
      localIndexOrder: props.localIndexOrder,
    })),
  );

const storedLayout = (stored: StoredSnapshot) =>
  decodeStoredSnapshot({ ...stored, entities: [], versions: [] }).pipe(
    Effect.map((values): Layout | undefined => {
      if (values === undefined) return undefined;
      const { snapshot } = values;
      return {
        topology: {
          primary: snapshot.primary,
          localSecondaryIndexes: byName(snapshot.localSecondaryIndexes),
          globalSecondaryIndexes: byName(snapshot.globalSecondaryIndexes),
        },
        localIndexOrder: snapshot.localSecondaryIndexes.map(({ name }) => name),
      };
    }),
    Effect.orDie,
  );

const refuseReplacement = (
  previous: Layout | undefined,
  current: Layout,
  logicalName: string,
) =>
  previous !== undefined && replacesTable(previous, current)
    ? Effect.fail(new SetupRefused(logicalName, 'replaces-table'))
    : Effect.void;

const planOptions = (props: TableSnapshotProps) =>
  ({
    mode: props.mode,
    hasRows: Effect.succeed(false),
    backfill: 'keep',
  }) as const;

const openTable = (config: DynamoDBConfig, snapshot: TableSnapshot) =>
  Effect.gen(function* () {
    const service = StdTableService(snapshot.logicalName);
    return (yield* service).contract;
  }).pipe(
    Effect.provide(
      DynamoDBAdapter.bind(
        {
          meta: {
            logicalName: snapshot.logicalName,
            primary: snapshot.topology.primary,
            localSecondaryIndexes: {},
            globalSecondaryIndexes: {},
            entities: [],
          },
        },
        { ...config, mode: 'persistent' },
      ).layer,
    ),
  );

export const checkLiveTable = (
  config: DynamoDBConfig,
  props: TableSnapshotProps,
  previous: TableSnapshotProps | undefined,
) =>
  Effect.gen(function* () {
    const snapshot = yield* TableSnapshot.parse(props.snapshot);
    const current: Layout = {
      topology: snapshot.topology,
      localIndexOrder: props.localIndexOrder,
    };
    if (previous !== undefined) {
      if (previous.tableName !== props.tableName)
        return yield* Effect.fail(
          new SetupRefused(previous.tableName, 'renames-table'),
        );
      yield* refuseReplacement(
        yield* layoutOf(previous),
        current,
        snapshot.logicalName,
      );
    }
    const live = yield* DynamoDBAdapter.describeTable(config);
    if (live === undefined) return;
    yield* refuseReplacement(liveLayout(live), current, snapshot.logicalName);
    const { current: unchanged, stored } = yield* readForCheck(
      yield* openTable(config, snapshot),
      snapshot,
      props.mode,
      props.localIndexOrder,
    );
    if (unchanged) return;
    const plan = yield* planTableSnapshot({
      ...planOptions(props),
      current: snapshot,
      stored,
    });
    if (plan.kind === 'wipe')
      return yield* Effect.fail(
        new SetupRefused(snapshot.logicalName, 'replaces-table', plan.changes),
      );
    yield* refuseReplacement(
      yield* storedLayout(stored),
      current,
      snapshot.logicalName,
    );
  });

export const recordLiveTable = (
  config: DynamoDBConfig,
  props: TableSnapshotProps,
) =>
  Effect.gen(function* () {
    const snapshot = yield* TableSnapshot.parse(props.snapshot);
    const current: Layout = {
      topology: snapshot.topology,
      localIndexOrder: props.localIndexOrder,
    };
    return yield* checkTableSnapshot({
      ...planOptions(props),
      contract: yield* openTable(config, snapshot),
      snapshot,
      localIndexOrder: props.localIndexOrder,
      wipe: () =>
        Effect.fail(new SetupRefused(snapshot.logicalName, 'replaces-table')),
      prepare: (_, stored) =>
        storedLayout(stored).pipe(
          Effect.flatMap((recorded) =>
            refuseReplacement(recorded, current, snapshot.logicalName),
          ),
        ),
    });
  });

const awsTable = (tableName: string) =>
  Effect.gen(function* () {
    const { AWSEnvironment } = yield* Effect.promise(
      () => import('@alchemy.run/aws'),
    );
    const found = yield* Effect.serviceOption(AWSEnvironment);
    if (Option.isNone(found))
      return yield* Effect.die(
        new Error(
          "std-toolkit: DynamoDB.table needs Alchemy's AWS providers. Provide AWS.providers() to std-toolkit's providers().",
        ),
      );
    const environment = yield* found.value;
    const config: DynamoDBConfig = {
      tableName,
      region: environment.region,
      ...(environment.endpoint === undefined
        ? {}
        : { endpoint: environment.endpoint }),
      credentials: () =>
        Effect.runPromise(
          environment.credentials.pipe(
            Effect.map((credentials) => ({
              accessKeyId: Redacted.value(credentials.accessKeyId),
              secretAccessKey: Redacted.value(credentials.secretAccessKey),
              ...(credentials.sessionToken === undefined
                ? {}
                : { sessionToken: Redacted.value(credentials.sessionToken) }),
            })),
          ),
        ),
    };
    return config;
  });

const diffProps = ({
  olds,
  news,
}: {
  readonly olds: TableSnapshotProps;
  readonly news: Input<TableSnapshotProps>;
}) =>
  Effect.succeed(
    !isResolved(news)
      ? undefined
      : same(olds, news)
        ? { action: 'noop' as const }
        : { action: 'update' as const },
  );

export const SnapshotCheckProvider = () =>
  Provider.succeed(SnapshotCheck, {
    diff: diffProps,
    reconcile: ({ news, olds }) =>
      awsTable(news.tableName).pipe(
        Effect.flatMap((config) => checkLiveTable(config, news, olds)),
        Effect.as(news),
      ),
    delete: () => Effect.void,
    read: ({ output }) => Effect.succeed(output),
  });

export const SnapshotRecordProvider = () =>
  Provider.succeed(SnapshotRecord, {
    diff: diffProps,
    reconcile: ({ news }) =>
      awsTable(news.tableName).pipe(
        Effect.flatMap((config) => recordLiveTable(config, news)),
        Effect.as(news),
      ),
    delete: () => Effect.void,
    read: ({ output }) => Effect.succeed(output),
  });
