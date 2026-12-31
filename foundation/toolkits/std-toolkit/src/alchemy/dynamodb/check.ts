import { isResolved, Resource, type Input } from 'alchemy';
import * as Provider from 'alchemy/Provider';
import { Effect } from 'effect';
import {
  DynamoDB as DynamoDBAdapter,
  type DynamoDBDatabase,
  type DynamoIndexKeys,
  type DynamoTableKeys,
} from '../../db/dynamodb/index.js';
import {
  checkTable,
  SetupRefused,
  splitVersionedName,
  StdTableService,
  type TableMode,
} from '../../db/index.js';
import { TableSnapshot } from '../../snapshot/index.js';
import type { Providers } from '../shared/collection/index.js';
import type { SerializedVersion } from '../shared/input/index.js';
import { awsDatabase } from './database.js';

export interface TableCheckProps extends SerializedVersion {
  readonly tableName: string;
  readonly mode: TableMode;
  readonly older: readonly SerializedVersion[];
}

export type TableCheck = Resource<
  'StdToolkit.DynamoDB.SnapshotCheck',
  TableCheckProps,
  TableCheckProps,
  never,
  Providers
>;

export const TableCheck = Resource<TableCheck>(
  'StdToolkit.DynamoDB.SnapshotCheck',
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

const layoutOf = (version: SerializedVersion) =>
  Effect.map(TableSnapshot.parse(version.snapshot), (snapshot): Layout => ({
    topology: snapshot.topology,
    localIndexOrder: version.localIndexOrder,
  }));

const contractOf = (database: DynamoDBDatabase, props: TableCheckProps) =>
  Effect.gen(function* () {
    const { topology, logicalName } = yield* TableSnapshot.parse(
      props.snapshot,
    );
    const { name } = splitVersionedName(logicalName);
    return yield* Effect.map(
      StdTableService(name),
      ({ contract }) => contract,
    ).pipe(
      Effect.provide(
        DynamoDBAdapter.layer(
          {
            meta: {
              logicalName: name,
              primary: topology.primary,
              localSecondaryIndexes: {},
              globalSecondaryIndexes: {},
            },
          },
          { database, tableName: props.tableName },
        ),
      ),
    );
  });

export const checkLiveTable = (
  database: DynamoDBDatabase,
  props: TableCheckProps,
  previous: Omit<TableCheckProps, 'older' | 'version'> | undefined,
) =>
  Effect.gen(function* () {
    const { tableName, mode } = props;
    const { logicalName } = yield* TableSnapshot.parse(props.snapshot);
    const { name } = splitVersionedName(logicalName);
    const current = yield* layoutOf(props);
    const refuseReplacing = (layout: Layout) =>
      replacesTable(layout, current)
        ? Effect.fail(new SetupRefused(name, 'replaces-table'))
        : Effect.void;
    if (previous !== undefined) {
      if (previous.tableName !== tableName)
        return yield* Effect.fail(
          new SetupRefused(previous.tableName, 'renames-table'),
        );
      yield* refuseReplacing(yield* layoutOf({ ...previous, version: 1 }));
    }
    const live = yield* DynamoDBAdapter.describeTable({ database, tableName });
    if (live === undefined) return;
    yield* refuseReplacing(liveLayout(live));
    yield* checkTable(yield* contractOf(database, props), {
      name,
      mode,
      versions: yield* Effect.forEach(
        [...props.older, props],
        ({ version, snapshot, localIndexOrder }) =>
          Effect.map(TableSnapshot.parse(snapshot), (parsed) => ({
            version,
            snapshot: parsed,
            localIndexOrder,
          })),
      ),
    });
  });

export const TableCheckProvider = () =>
  Provider.succeed(TableCheck, {
    diff: ({
      olds,
      news,
    }: {
      readonly olds: TableCheckProps;
      readonly news: Input<TableCheckProps>;
    }) =>
      Effect.succeed(
        !isResolved(news)
          ? undefined
          : {
              action: same(olds, news)
                ? ('noop' as const)
                : ('update' as const),
            },
      ),
    reconcile: ({ news, olds }) =>
      awsDatabase.pipe(
        Effect.flatMap((database) => checkLiveTable(database, news, olds)),
        Effect.as(news),
      ),
    delete: () => Effect.void,
    read: ({ output }) => Effect.succeed(output),
  });
