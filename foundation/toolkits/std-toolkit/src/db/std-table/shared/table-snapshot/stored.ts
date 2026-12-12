import { Effect } from 'effect';
import { nextUlid } from '../../../../core/index.js';
import { TableSnapshot } from '../../../../snapshot/index.js';
import {
  ConditionFailure,
  conditionFailed,
  isInternalEntity,
  type ContractFailure,
  type StdTableContract,
  type StoredData,
  type StoredItem,
  type StoredKey,
  StdTableService,
} from '../table-contract/index.js';
import type { DatabaseError } from '../entity/index.js';
import {
  SnapshotEntities,
  type SnapshotValue,
  type SnapshotVersionValue,
} from '../definition/index.js';
import {
  dbError,
  fromStored,
  fromStoredSingle,
  singleKey,
  toStored,
  toStoredSingle,
} from '../entity/index.js';
import {
  deriveStorageKey,
  encodeCompositeKey,
  valueReader,
} from '../entity/index.js';
import { canonical, snapshotHash } from './hash.js';
import type { TableMode } from './refusal.js';
import {
  joinTableSnapshot,
  SnapshotUnreadable,
  splitTableSnapshot,
  type SnapshotValues,
  type StoredTableSnapshot,
} from './split.js';

export interface StoredSnapshot {
  readonly snapshot: StoredItem | null;
  readonly entities: readonly StoredItem[];
  readonly versions: readonly StoredItem[];
}

const PAGE = 100;

const snapshotKey = singleKey(SnapshotEntities.snapshot.name);

const partition = (entity: string) => encodeCompositeKey([entity]);

const readPartition = (contract: StdTableContract, entity: string) =>
  Effect.gen(function* () {
    const items: StoredItem[] = [];
    let startAfter: StoredKey | undefined;
    for (;;) {
      const page = yield* contract.queryItems({
        pk: partition(entity),
        descending: false,
        limit: PAGE,
        consistent: true,
        ...(startAfter === undefined ? {} : { startAfter }),
      });
      items.push(...page.items);
      const last = page.items.at(-1);
      if (!page.hasMore || last === undefined) return items;
      startAfter = { pk: last.pk, sk: last.sk };
    }
  });

export const readSnapshotRecord = (
  contract: StdTableContract,
): Effect.Effect<StoredItem | null, ContractFailure> =>
  contract.getItem(snapshotKey, { consistent: true });

export const readStoredSnapshot = (
  contract: StdTableContract,
  snapshot?: StoredItem | null,
): Effect.Effect<StoredSnapshot, ContractFailure> =>
  Effect.all(
    {
      snapshot:
        snapshot === undefined
          ? readSnapshotRecord(contract)
          : Effect.succeed(snapshot),
      entities: readPartition(contract, SnapshotEntities.entity.name),
      versions: readPartition(contract, SnapshotEntities.version.name),
    },
    { concurrency: 3 },
  );

const live = (items: readonly StoredItem[]) =>
  items.filter((item) => !item.meta._d);

export const recordedSnapshot = (stored: StoredSnapshot): StoredItem | null =>
  stored.snapshot === null || stored.snapshot.meta._d ? null : stored.snapshot;

export const hasStoredItems = (stored: StoredSnapshot): boolean =>
  recordedSnapshot(stored) !== null ||
  live(stored.entities).length > 0 ||
  live(stored.versions).length > 0;

export const decodeStoredItems = (
  stored: StoredSnapshot,
): Effect.Effect<
  Omit<SnapshotValues, 'snapshot'> & {
    readonly snapshot: SnapshotValue | null;
  },
  SnapshotUnreadable
> =>
  Effect.gen(function* () {
    const record = recordedSnapshot(stored);
    const snapshot =
      record === null
        ? null
        : yield* fromStoredSingle(SnapshotEntities.snapshot.schema, record);
    const entities = yield* Effect.forEach(live(stored.entities), (item) =>
      fromStored(SnapshotEntities.entity.schema, item),
    );
    const versions = yield* Effect.forEach(live(stored.versions), (item) =>
      fromStored(SnapshotEntities.version.schema, item),
    );
    return {
      snapshot: snapshot === null ? null : (snapshot.value as SnapshotValue),
      entities: entities.map(({ value }) => value),
      versions: versions.map(({ value }) => value),
    };
  }).pipe(
    Effect.mapError(
      (cause) =>
        new SnapshotUnreadable(
          `Stored snapshot items do not read: ${cause.message}`,
          cause,
        ),
    ),
  );

export const decodeStoredSnapshot = (
  stored: StoredSnapshot,
): Effect.Effect<SnapshotValues | undefined, SnapshotUnreadable> =>
  decodeStoredItems(stored).pipe(
    Effect.map(({ snapshot, ...rest }) =>
      snapshot === null ? undefined : { ...rest, snapshot },
    ),
  );

export const storedTableSnapshot = <Name extends string>(
  table:
    | { readonly logicalName: Name }
    | { readonly meta: { readonly logicalName: Name } },
): Effect.Effect<
  StoredTableSnapshot | null,
  DatabaseError | SnapshotUnreadable,
  StdTableService<Name>
> => {
  const logicalName =
    'meta' in table ? table.meta.logicalName : table.logicalName;
  return Effect.gen(function* () {
    const { contract } = yield* StdTableService(logicalName);
    const stored = yield* readStoredSnapshot(contract).pipe(
      Effect.mapError((failure) => dbError('storedTableSnapshot', failure)),
    );
    const values = yield* decodeStoredSnapshot(stored);
    return values === undefined ? null : yield* joinTableSnapshot(values);
  }).pipe(
    Effect.withSpan('StdTable.storedTableSnapshot', {
      attributes: { entity: logicalName },
    }),
  );
};

export const storedMode = (item: StoredItem): TableMode =>
  item.data.mode === 'disposable' ? 'disposable' : 'persistent';

export const tableHasRows = (
  contract: StdTableContract,
): Effect.Effect<boolean, ContractFailure> =>
  Effect.gen(function* () {
    let startAfter: StoredKey | undefined;
    for (;;) {
      const page = yield* contract.scanItems({
        limit: PAGE,
        ...(startAfter === undefined ? {} : { startAfter }),
      });
      if (page.items.some((item) => !isInternalEntity(item.meta._e)))
        return true;
      const last = page.items.at(-1);
      if (!page.hasMore || last === undefined) return false;
      startAfter = { pk: last.pk, sk: last.sk };
    }
  });

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

interface Desired {
  readonly entity: string;
  readonly key: StoredKey;
  readonly data: StoredData;
}

const target = ({ pk, sk }: StoredKey) => `${pk}\0${sk}`;

const encodeSnapshot = (value: SnapshotValue) =>
  toStoredSingle(
    SnapshotEntities.snapshot.schema,
    value,
    SnapshotEntities.snapshot.name,
  ).pipe(
    Effect.map((encoded): Desired => ({
      entity: SnapshotEntities.snapshot.name,
      key: snapshotKey,
      data: encoded.value,
    })),
  );

const encodeKeyed = <
  E extends typeof SnapshotEntities.entity | typeof SnapshotEntities.version,
>(
  entity: E,
  value: E['schema']['Type'],
) =>
  toStored(entity.schema, value, entity.name).pipe(
    Effect.map((encoded): Desired => ({
      entity: entity.name,
      key: deriveStorageKey(entity.name, valueReader(value), entity.primary),
      data: encoded.value,
    })),
  );

const inWriteOrder = (versions: readonly SnapshotVersionValue[]) => {
  const named = new Map<string, Set<string>>();
  for (const { schema, shape } of versions) {
    const names = named.get(schema) ?? new Set<string>();
    for (const name of TableSnapshot.references(shape)) names.add(name);
    named.set(schema, names);
  }
  const order: string[] = [];
  const visited = new Set<string>();
  const visit = (schema: string) => {
    if (visited.has(schema)) return;
    visited.add(schema);
    [...(named.get(schema) ?? [])].sort(compare).forEach(visit);
    order.push(schema);
  };
  [...named.keys()].sort(compare).forEach(visit);
  const rank = new Map(order.map((schema, at) => [schema, at]));
  return [...versions].sort(
    (left, right) =>
      rank.get(left.schema)! - rank.get(right.schema)! ||
      left.position - right.position,
  );
};

const widenedSnapshot = (
  record: StoredItem,
  code: SnapshotValue,
): Effect.Effect<SnapshotValue> =>
  fromStoredSingle(SnapshotEntities.snapshot.schema, record).pipe(
    Effect.map(({ value }) => {
      const prior = value as SnapshotValue;
      const taken = new Set(
        [...prior.localSecondaryIndexes, ...prior.globalSecondaryIndexes].map(
          ({ name }) => name,
        ),
      );
      const added = <T extends { readonly name: string }>(
        indexes: readonly T[],
      ) => indexes.filter(({ name }) => !taken.has(name));
      return {
        ...prior,
        hash: null,
        localSecondaryIndexes: [
          ...prior.localSecondaryIndexes,
          ...added(code.localSecondaryIndexes),
        ],
        globalSecondaryIndexes: [
          ...prior.globalSecondaryIndexes,
          ...added(code.globalSecondaryIndexes),
        ],
      };
    }),
    Effect.orElseSucceed(() => ({
      ...code,
      mode: storedMode(record),
      hash: null,
    })),
  );

interface Write {
  readonly item: StoredItem;
  readonly condition:
    | { readonly kind: 'not-exists' }
    | { readonly kind: 'updated'; readonly value: string };
}

const putsFor = (
  desired: readonly Desired[],
  existing: readonly StoredItem[],
  version: string,
): Write[] => {
  const found = new Map(existing.map((item) => [target(item), item]));
  return desired.flatMap((want): Write[] => {
    const prior = found.get(target(want.key));
    if (
      prior !== undefined &&
      !prior.meta._d &&
      canonical(prior.data) === canonical(want.data)
    )
      return [];
    return [
      {
        item: {
          ...want.key,
          meta: { _e: want.entity, _u: version, _d: false },
          data: want.data,
          keys: {},
        },
        condition:
          prior === undefined
            ? { kind: 'not-exists' }
            : { kind: 'updated', value: prior.meta._u },
      },
    ];
  });
};

const tombstonesFor = (
  desired: readonly Desired[],
  existing: readonly StoredItem[],
  version: string,
): Write[] => {
  const wanted = new Set(desired.map(({ key }) => target(key)));
  return existing
    .filter((item) => !item.meta._d && !wanted.has(target(item)))
    .map((item) => ({
      item: { ...item, meta: { ...item.meta, _u: version, _d: true } },
      condition: { kind: 'updated', value: item.meta._u },
    }));
};

const isConditionFailure = (cause: unknown): cause is ConditionFailure =>
  cause instanceof ConditionFailure;

const alreadyWritten = (contract: StdTableContract, item: StoredItem) =>
  contract
    .getItem({ pk: item.pk, sk: item.sk }, { consistent: true })
    .pipe(
      Effect.map(
        (found) =>
          found !== null &&
          found.meta._e === item.meta._e &&
          found.meta._d === item.meta._d &&
          canonical(found.data) === canonical(item.data),
      ),
    );

const writesFor = (
  values: SnapshotValues,
  stored: StoredSnapshot,
  version: string,
  hash: string,
) =>
  Effect.gen(function* () {
    const record = recordedSnapshot(stored);
    const recorded = stored.snapshot === null ? [] : [stored.snapshot];
    const versions = yield* Effect.forEach(
      inWriteOrder(values.versions),
      (value) => encodeKeyed(SnapshotEntities.version, value),
    );
    const entities = yield* Effect.forEach(values.entities, (value) =>
      encodeKeyed(SnapshotEntities.entity, value),
    );
    const items = [
      ...putsFor(versions, stored.versions, version),
      ...putsFor(entities, stored.entities, version),
      ...tombstonesFor(entities, stored.entities, version),
      ...tombstonesFor(versions, stored.versions, version),
    ];
    const opening =
      record === null || items.length === 0
        ? []
        : putsFor(
            [
              yield* encodeSnapshot(
                yield* widenedSnapshot(record, values.snapshot),
              ),
            ],
            [record],
            version,
          );
    const closing = putsFor(
      [yield* encodeSnapshot({ ...values.snapshot, hash })],
      opening.length === 0 ? recorded : opening.map(({ item }) => item),
      version,
    );
    return [...opening, ...items, ...closing];
  }).pipe(Effect.orDie);

export const writeTableSnapshot = (
  contract: StdTableContract,
  stored: StoredSnapshot,
  current: TableSnapshot,
  mode: TableMode,
  localIndexOrder?: readonly string[],
): Effect.Effect<number, ContractFailure> =>
  Effect.gen(function* () {
    const values = splitTableSnapshot(current, mode, localIndexOrder);
    const hash = yield* snapshotHash(current, localIndexOrder);
    const version = yield* nextUlid;
    const writes = yield* writesFor(values, stored, version, hash);
    let skipped = false;
    const put = (write: (typeof writes)[number]) =>
      contract.writeItem(write).pipe(
        Effect.catchIf(isConditionFailure, (cause) =>
          alreadyWritten(contract, write.item).pipe(
            Effect.flatMap((same) => {
              skipped ||= same;
              return same ? Effect.void : Effect.fail(cause);
            }),
          ),
        ),
      );
    const last = writes.at(-1);
    const closes = last?.item.meta._e === SnapshotEntities.snapshot.name;
    for (const write of closes ? writes.slice(0, -1) : writes)
      yield* put(write);
    let closing = closes && last !== undefined ? [last] : [];
    if (skipped) {
      const after = yield* readStoredSnapshot(contract);
      const remaining = yield* writesFor(values, after, version, hash);
      if (
        remaining.some(
          ({ item }) => item.meta._e !== SnapshotEntities.snapshot.name,
        )
      )
        return yield* Effect.fail(conditionFailed());
      closing = remaining;
    }
    for (const write of closing) yield* put(write);
    return writes.length;
  });
