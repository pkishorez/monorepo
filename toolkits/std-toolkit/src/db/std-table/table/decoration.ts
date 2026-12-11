import { Effect, Stream } from 'effect';
import type { ChangeNotice } from '../../../core/index.js';
import type { AnyEntityESchema } from '../../../eschema/index.js';
import type { TableSnapshot, TableSource } from '../../../snapshot/index.js';
import {
  captureTable,
  storedTableSnapshot,
  type SnapshotUnreadable,
  type StoredTableSnapshot,
} from '../shared/table-snapshot/index.js';
import {
  DatabaseError,
  EntityNotFound,
  PrimaryKeyDrift,
  ReindexConflict,
} from '../shared/entity/index.js';
import {
  ConditionFailure,
  isInternalEntity,
  StdTableService,
  type ContractFailure,
  type StoredItem,
} from '../shared/table-contract/index.js';
import {
  definedEntities,
  internalEntities,
  SnapshotEntities,
  type EntityDefinitionOf,
  type KeyedEntityDefinition,
  type SingleEntityDefinition,
  type TableDefinition,
} from '../shared/definition/index.js';
import {
  changesOrEmpty,
  dbError,
  failReason,
  fromStored,
  toStored,
  makeStoredItem,
  makeKeyedEntity,
  makeSingleEntity,
  transactOps,
  type AnyTransactOp,
  type TableEffect,
} from '../shared/entity/index.js';
import { scanStream } from './scan.js';
import type {
  DriftResult,
  EntityRecord,
  ScanOptions,
  StdTableHandle,
  StdTableMeta,
  StoredSnapshotReads,
  TableStream,
} from './table.js';

const sameKeys = (
  left: Readonly<Record<string, string>>,
  right: Readonly<Record<string, string>>,
): boolean => {
  const leftEntries = Object.entries(left);
  return (
    leftEntries.length === Object.keys(right).length &&
    leftEntries.every(([key, value]) => right[key] === value)
  );
};

/**
 * The internal entities' surfaces with only their reads kept, so nothing an
 * app holds can write them: only setup does, through the contract.
 */
const storedSnapshotReads = <Name extends string>(
  internal: readonly EntityDefinitionOf[],
): StoredSnapshotReads<Name> => {
  const registered = (name: string) =>
    internal.find((entity) => entity.name === name);
  const consistent = { consistent: true };
  const snapshot = makeSingleEntity(
    registered(SnapshotEntities.snapshot.name) as SingleEntityDefinition,
    consistent,
  );
  const keyed = (name: string) => {
    const { meta, get, query } = makeKeyedEntity(
      registered(name) as KeyedEntityDefinition<
        Name,
        AnyEntityESchema,
        readonly string[],
        readonly [string]
      >,
      consistent,
    );
    return Object.freeze({ meta, get, query });
  };
  return Object.freeze({
    snapshot: Object.freeze({
      meta: snapshot.meta,
      get: snapshot.get,
    }),
    entity: keyed(SnapshotEntities.entity.name),
    version: keyed(SnapshotEntities.version.name),
  }) as unknown as StoredSnapshotReads<Name>;
};

const isEntityDefinition = (value: unknown): value is EntityDefinitionOf =>
  typeof value === 'object' &&
  value !== null &&
  ((value as { kind?: unknown }).kind === 'keyed' ||
    (value as { kind?: unknown }).kind === 'single');

/**
 * The record's entities, checked against the table they are made into
 * (ADR 0009): each was defined on this very definition, none appears twice,
 * and none defined on it is left out.
 */
const checkedEntities = <Name extends string>(
  definition: TableDefinition<Name>,
  entities: EntityRecord<Name>,
): readonly EntityDefinitionOf<Name>[] => {
  const table = definition.logicalName;
  const seen = new Map<string, string>();
  const checked: EntityDefinitionOf<Name>[] = [];
  for (const [key, entity] of Object.entries(entities)) {
    if (!isEntityDefinition(entity))
      throw new Error(
        `StdTable "${table}": "${key}" is not an entity; build it with table.entity(…).build() or table.singleEntity(…).default(…)`,
      );
    if (entity.table !== (definition as unknown as TableDefinition))
      throw new Error(
        `StdTable "${table}": entity "${entity.name}" (key "${key}") was defined on ${
          entity.table.logicalName === table
            ? 'another definition of this table'
            : `table "${entity.table.logicalName}"`
        }`,
      );
    const taken = seen.get(entity.name);
    if (taken !== undefined)
      throw new Error(
        `StdTable "${table}": entity "${entity.name}" is under both "${taken}" and "${key}"`,
      );
    seen.set(entity.name, key);
    checked.push(entity as EntityDefinitionOf<Name>);
  }
  return checked;
};

const missingEntities = (
  definition: TableDefinition,
  entities: readonly EntityDefinitionOf[],
): readonly string[] =>
  definedEntities(definition)
    .filter((defined) => !entities.includes(defined))
    .map(({ name }) => name);

const missingMessage = (table: string, missing: readonly string[]) =>
  `StdTable "${table}": ${missing.map((name) => `"${name}"`).join(', ')} ${
    missing.length === 1 ? 'is' : 'are'
  } defined on the table but not passed to StdTable.make`;

/**
 * Throws unless the StdTable holds every entity defined on its table. Setup
 * runs it again, since an entity can be defined after `make` ran. It finds
 * the table definition through the entities themselves, so a copy of a
 * StdTable is checked too.
 */
export const assertEntitiesComplete = (table: {
  readonly meta?: { readonly entities?: readonly object[] };
  readonly entities?: readonly object[] | Readonly<Record<string, unknown>>;
}): void => {
  const raw =
    table.meta?.entities ??
    (Array.isArray(table.entities) ? table.entities : []);
  const entities = raw as readonly EntityDefinitionOf[];
  // A topology-only source, as some adapter-native setups pass, has no
  // entities to check.
  const definition = entities[0]?.table;
  if (definition === undefined) return;
  const missing = missingEntities(definition, entities);
  if (missing.length > 0)
    throw new Error(missingMessage(definition.logicalName, missing));
};

export const scanTable = <Name extends string>(
  table: { readonly meta: { readonly logicalName: Name } },
  options?: ScanOptions,
): TableStream<StoredItem, Name> => {
  const logicalName = table.meta.logicalName;
  const attributes = { entity: logicalName };
  return Stream.unwrap(
    Effect.map(StdTableService(logicalName), (service) =>
      scanStream(service.contract, options?.parallelism ?? 1).pipe(
        Stream.mapError((error) => dbError('scan', error as ContractFailure)),
      ),
    ),
  ).pipe(Stream.withSpan('StdTable.scan', { attributes }));
};

export const driftItem = <Name extends string>(
  table: {
    readonly meta: Pick<StdTableMeta<Name>, 'logicalName' | 'entities'>;
  },
  item: StoredItem,
): TableEffect<DriftResult, Name> =>
  Effect.gen(function* () {
    // Only setup writes the internal entities, so they are not found here.
    const found = isInternalEntity(item.meta._e)
      ? undefined
      : table.meta.entities.find(
          (candidate) =>
            !isInternalEntity(candidate.name) &&
            candidate.name === item.meta._e,
        );
    if (found === undefined)
      return yield* failReason(new EntityNotFound({ entity: item.meta._e }));
    // SingleEntity has no secondary indexes, so its key never drifts.
    if (found.kind === 'single') return { drifted: false, currentForm: item };
    const decoded = yield* fromStored(found.schema, item);
    const encoded = yield* toStored(
      found.schema,
      decoded.value,
      found.name,
      item.meta,
    );
    const currentForm = makeStoredItem(
      found,
      decoded.value,
      encoded,
      item.meta._u,
      item.meta._d,
    );
    if (item.pk !== currentForm.pk || item.sk !== currentForm.sk)
      return yield* failReason(
        new PrimaryKeyDrift({
          entity: found.name,
          storedKey: { pk: item.pk, sk: item.sk },
          currentKey: { pk: currentForm.pk, sk: currentForm.sk },
        }),
      );
    const drifted = !sameKeys(item.keys, currentForm.keys);
    return { drifted, currentForm };
  });

export const reindexItem = <Name extends string>(
  table: { readonly meta: { readonly logicalName: Name } },
  currentForm: StoredItem,
): TableEffect<void, Name> =>
  Effect.gen(function* () {
    if (isInternalEntity(currentForm.meta._e))
      return yield* failReason(
        new EntityNotFound({ entity: currentForm.meta._e }),
      );
    const contract = (yield* StdTableService(table.meta.logicalName)).contract;
    yield* contract
      .writeItem({
        item: currentForm,
        condition: { kind: 'updated', value: currentForm.meta._u },
      })
      .pipe(
        Effect.mapError((error) =>
          error instanceof ConditionFailure
            ? new DatabaseError({
                reason: new ReindexConflict({
                  entity: currentForm.meta._e,
                  observedU: currentForm.meta._u,
                }),
              })
            : dbError('reindex', error as ContractFailure),
        ),
      );
  });

export const dangerouslyRemoveAllItems = <Name extends string>(
  table: { readonly meta: { readonly logicalName: Name } },
  _confirmation: 'I KNOW WHAT I AM DOING',
): TableEffect<{ readonly itemsDeleted: number }, Name> =>
  Effect.gen(function* () {
    const contract = (yield* StdTableService(table.meta.logicalName)).contract;
    const itemsDeleted = yield* contract
      .hardDeleteAllItems()
      .pipe(
        Effect.mapError((error) =>
          dbError('dangerouslyRemoveAllItems', error as ContractFailure),
        ),
      );
    return { itemsDeleted };
  });

export const readSnapshot = (table: StdTableHandle): TableSnapshot =>
  table.meta.snapshot;

export const readStoredSnapshot = <Name extends string>(table: {
  readonly meta: { readonly logicalName: Name };
}): Effect.Effect<
  StoredTableSnapshot | null,
  DatabaseError | SnapshotUnreadable,
  StdTableService<Name>
> => storedTableSnapshot(table.meta);

export const makeStdTable = <Name extends string>(
  definition: TableDefinition<Name>,
  record: EntityRecord<Name>,
) => {
  const appEntities = checkedEntities(definition, record);
  const missing = missingEntities(definition, appEntities);
  if (missing.length > 0)
    throw new Error(missingMessage(definition.logicalName, missing));
  const internal = internalEntities(definition) as EntityDefinitionOf<Name>[];
  const allEntities = Object.freeze([...internal, ...appEntities]);
  const attributes = { entity: definition.logicalName };
  const surfaces = Object.freeze(
    Object.fromEntries(
      Object.entries(record).map(([key, entity]) => [
        key,
        entity.kind === 'keyed'
          ? makeKeyedEntity(
              entity as KeyedEntityDefinition<
                Name,
                AnyEntityESchema,
                readonly string[],
                readonly [string]
              >,
            )
          : makeSingleEntity(entity as SingleEntityDefinition<Name>),
      ]),
    ),
  );
  const meta: StdTableMeta<Name> = {
    logicalName: definition.logicalName,
    primary: definition.primary,
    localSecondaryIndexes: definition.localSecondaryIndexes,
    globalSecondaryIndexes: definition.globalSecondaryIndexes,
    entities: allEntities,
    get snapshot(): TableSnapshot {
      return captureTable(meta as unknown as TableSource);
    },
    storedSnapshot: storedSnapshotReads<Name>(internal),
  };
  return Object.freeze({
    entities: surfaces,
    meta: Object.freeze(meta),
    transact(ops: readonly AnyTransactOp<Name>[]) {
      return transactOps(definition.logicalName, ops).pipe(
        Effect.withSpan('StdTable.transact', { attributes }),
      );
    },
    // Table-wide: every entity broadcasting through this Broadcaster, not
    // just this table's — Entity Meta carries no table identity to filter by.
    // The internal entities describe a table, not its rows, so it skips them.
    subscribe: (): Stream.Stream<ChangeNotice> =>
      changesOrEmpty().pipe(
        Stream.filter((notice) => !isInternalEntity(notice.meta._e)),
        Stream.withSpan('StdTable.subscribe', { attributes }),
      ),
  });
};
