import { Effect, Stream } from 'effect';
import { nextUlid, type Entity } from '../../../../core/index.js';
import type { AnyEntityESchema } from '../../../../eschema/index.js';
import {
  CheckRefused,
  DatabaseError,
  ItemAlreadyExists,
  NoItemToCheck,
  NoItemToUpdate,
  PrimaryKeyUpdateNotSupported,
} from './error.js';
import {
  StdTableService,
  ConditionFailure,
  type JsonObject,
  type ContractFailure,
  type StoredData,
  type StoredItem,
  type StoredKey,
  type ItemCondition,
} from '../table-contract/index.js';
import { recordReader, valueReader, type KeyReader } from './key/index.js';
import type {
  AccessPatternMap,
  KeyedEntityDefinition,
} from '../definition/index.js';
import { queryEntity } from './query.js';
import { broadcast, dbError, failReason, subscribe } from './effects.js';
import { transactOps } from './transact.js';
import type {
  CheckOp,
  EntityInvariant,
  EntityKey,
  EntityValue,
  InsertValue,
  KeyedEntity,
  PutOp,
  PutOptions,
  PutResult,
  TransactOp,
  QueryOptions,
  UpdateInput,
  UpdateValue,
  WriteOptions,
} from './entity.js';
import {
  derivedKey,
  entityResult,
  fromForeign,
  fromStored,
  makeStoredItem,
  toStored,
} from './storage.js';

export const makeKeyedEntity = <
  Name extends string,
  S extends AnyEntityESchema,
  Pk extends readonly string[],
  Patterns extends AccessPatternMap,
>(
  definition: KeyedEntityDefinition<
    Name,
    S,
    Pk,
    readonly [S['idField']],
    Patterns
  >,
  reads: { readonly consistent?: boolean } = {},
): KeyedEntity<Name, S, Pk, Patterns> => {
  const service = StdTableService(definition.table.logicalName);
  const readItem = (key: StoredKey, consistent?: boolean) =>
    Effect.gen(function* () {
      const contract = (yield* service).contract;
      return yield* contract
        .getItem(key, consistent === undefined ? undefined : { consistent })
        .pipe(
          Effect.mapError((error) =>
            dbError('get', error as ContractFailure, definition.name),
          ),
        );
    });
  const keyOf = (key: EntityKey<S, Pk>) =>
    recordReader(key as Readonly<Record<string, unknown>>);
  const readRaw = (key: EntityKey<S, Pk>, consistent?: boolean) =>
    readItem(derivedKey(definition, keyOf(key)), consistent);
  const decodeCurrent = (item: StoredItem) =>
    fromStored(definition.schema, item) as Effect.Effect<
      Entity<EntityValue<S>>,
      DatabaseError
    >;
  const read = (key: EntityKey<S, Pk>) =>
    readRaw(key, reads.consistent).pipe(
      Effect.flatMap((item) =>
        item === null
          ? Effect.succeed(null)
          : (decodeCurrent(item) as Effect.Effect<
              Entity<EntityValue<S>> | null,
              DatabaseError
            >),
      ),
    );

  const conditionalPut = (
    encoded: Entity<StoredData>,
    value: EntityValue<S>,
    deleted: boolean,
    version: string,
    condition: ItemCondition | undefined,
  ) => {
    const item = makeStoredItem(definition, value, encoded, version, deleted);
    return {
      write: {
        kind: 'put' as const,
        item,
        ...(condition === undefined ? {} : { condition }),
      },
      entity: entityResult(item, value) as Entity<EntityValue<S>>,
    };
  };

  const applyUpdate = (
    kind: 'updateOp' | 'deleteOp' | 'restoreOp',
    update: UpdateInput<S>,
    options: WriteOptions<EntityValue<S>> | undefined,
    current: StoredItem | null,
    version: string,
  ) =>
    Effect.gen(function* () {
      if (current === null)
        return yield* failReason(
          new NoItemToUpdate({ entity: definition.name }),
        );
      const existing = yield* decodeCurrent(current);
      const check = options?.check;
      if (check !== undefined && check(existing.value) !== true)
        return yield* failReason(new CheckRefused({ entity: definition.name }));
      const deleted =
        kind === 'deleteOp'
          ? true
          : kind === 'restoreOp'
            ? false
            : current.meta._d;
      const partial =
        kind === 'updateOp'
          ? typeof update === 'function'
            ? update(existing.value)
            : update
          : ({} as UpdateValue<S>);
      const value = { ...existing.value, ...partial } as EntityValue<S>;
      const before = valueReader(existing.value);
      const after = valueReader(value);
      const changedPrimaryFields = [
        ...definition.primary.pk,
        ...definition.primary.sk,
      ].filter((component) => before(component) !== after(component));
      if (changedPrimaryFields.length > 0)
        return yield* failReason(
          new PrimaryKeyUpdateNotSupported({
            entity: definition.name,
            fields: changedPrimaryFields,
          }),
        );
      const encoded = yield* toStored(
        definition.schema,
        value,
        definition.name,
      );
      return conditionalPut(
        encoded,
        value,
        deleted,
        version,
        options?.lastWriteWins
          ? undefined
          : { kind: 'updated', value: current.meta._u },
      );
    });

  const located = (read: KeyReader) => {
    const derived = derivedKey(definition, read);
    return { key: derived, target: `${derived.pk}\0${derived.sk}` };
  };

  const insertOp = (value: InsertValue<S>) =>
    Effect.gen(function* () {
      const full = value as object as EntityValue<S>;
      const encoded = yield* toStored(definition.schema, full, definition.name);
      const item = makeStoredItem(definition, full, encoded, '', false);
      return {
        tableName: definition.table.logicalName,
        entityName: definition.name,
        key: { pk: item.pk, sk: item.sk },
        target: `${item.pk}\0${item.sk}`,
        readsCurrent: false,
        operationKind: 'insertOp' as const,
        apply: (_current: StoredItem | null, version: string) =>
          Effect.succeed(
            conditionalPut(encoded, full, false, version, {
              kind: 'not-exists',
            }),
          ),
      } as TransactOp<Name, EntityValue<S>>;
    });

  const updateOp = (
    kind: 'updateOp' | 'deleteOp' | 'restoreOp',
    key: EntityKey<S, Pk>,
    update: UpdateInput<S>,
    options?: WriteOptions<EntityValue<S>>,
  ) =>
    Effect.sync((): TransactOp<Name, EntityValue<S>> => ({
      tableName: definition.table.logicalName,
      entityName: definition.name,
      ...located(keyOf(key)),
      readsCurrent: true,
      operationKind: kind,
      apply: (current, version) =>
        applyUpdate(kind, update, options, current, version),
    }));

  const conditionOp = (read: KeyReader, condition: ItemCondition) =>
    Effect.sync((): CheckOp<Name> => {
      const at = located(read);
      return {
        tableName: definition.table.logicalName,
        entityName: definition.name,
        ...at,
        readsCurrent: false,
        operationKind: 'checkOp',
        apply: () =>
          Effect.succeed({
            write: { kind: 'check' as const, key: at.key, condition },
            entity: null,
          }),
      };
    });

  const getAndCheckOp = (
    key: EntityKey<S, Pk>,
    check: EntityInvariant<EntityValue<S>>,
  ) =>
    Effect.sync((): CheckOp<Name> => {
      const at = located(keyOf(key));
      return {
        tableName: definition.table.logicalName,
        entityName: definition.name,
        ...at,
        readsCurrent: true,
        operationKind: 'checkOp',
        apply: (current) =>
          Effect.gen(function* () {
            if (current === null || current.meta._d)
              return yield* failReason(
                new NoItemToCheck({ entity: definition.name }),
              );
            const existing = yield* decodeCurrent(current);
            if (check(existing.value) !== true)
              return yield* failReason(
                new CheckRefused({ entity: definition.name }),
              );
            return {
              write: {
                kind: 'check' as const,
                key: at.key,
                condition: {
                  kind: 'updated' as const,
                  value: current.meta._u,
                },
              },
              entity: null,
            };
          }),
      };
    });

  // Another system's Entity, read through the schema and laid out as it is
  // stored: keys derived from the latest value, the given `_u` and `_d` kept.
  const preparePut = (given: Entity<unknown>) =>
    Effect.gen(function* () {
      const decoded = (yield* fromForeign(definition.schema, given)) as Entity<
        EntityValue<S>
      >;
      const encoded = yield* toStored(
        definition.schema,
        decoded.value,
        definition.name,
      );
      const item = makeStoredItem(
        definition,
        decoded.value,
        encoded,
        decoded.meta._u,
        decoded.meta._d,
      );
      const entity = entityResult(item, decoded.value) as Entity<
        EntityValue<S>
      >;
      const key = { pk: item.pk, sk: item.sk };
      const op: PutOp<Name, EntityValue<S>> = {
        tableName: definition.table.logicalName,
        entityName: definition.name,
        key,
        target: `${item.pk}\0${item.sk}`,
        readsCurrent: true,
        operationKind: 'putOp',
        // Not newer: assert the stored item is where it was read, write nothing.
        apply: (current) =>
          Effect.succeed(
            current !== null && current.meta._u >= item.meta._u
              ? {
                  write: {
                    kind: 'check' as const,
                    key,
                    condition: {
                      kind: 'updated' as const,
                      value: current.meta._u,
                    },
                  },
                  entity: null,
                }
              : {
                  write: {
                    kind: 'put' as const,
                    item,
                    condition:
                      current === null
                        ? { kind: 'not-exists' as const }
                        : { kind: 'updated' as const, value: current.meta._u },
                  },
                  entity,
                },
          ),
      };
      return { op, entity };
    });

  const putOne = (given: Entity<unknown>, retries: number) =>
    Effect.gen(function* () {
      const { op, entity } = yield* preparePut(given);
      const contract = (yield* service).contract;
      for (let attempt = 0; ; attempt++) {
        const applied = yield* op.apply(yield* readItem(op.key, true), '');
        if (applied.entity === null)
          return { status: 'skipped', entity } as PutResult<EntityValue<S>>;
        // Once written it is broadcast, even if interrupted in between.
        const written = yield* contract.writeItem(applied.write).pipe(
          Effect.tap(() => broadcast(applied.entity)),
          Effect.result,
          Effect.uninterruptible,
        );
        if (written._tag === 'Success')
          return { status: 'written', entity } as PutResult<EntityValue<S>>;
        if (
          !(written.failure instanceof ConditionFailure) ||
          attempt >= retries
        )
          return yield* Effect.fail(
            dbError('put', written.failure, definition.name),
          );
      }
    });

  const transactWithRetry = (
    ops: readonly PutOp<Name, EntityValue<S>>[],
    retries: number,
  ) =>
    Effect.gen(function* () {
      for (let attempt = 0; ; attempt++) {
        const result = yield* transactOps(
          definition.table.logicalName,
          ops,
        ).pipe(Effect.result);
        if (result._tag === 'Success') return result.success;
        if (
          result.failure.reason._tag !== 'TransactFailed' ||
          attempt >= retries
        )
          return yield* Effect.fail(result.failure);
      }
    });

  // Every Entity is read first, so a bad one writes nothing. Newer wins inside
  // the batch too: one op per item, for the newest `_u`; the rest are skipped.
  const putMany = (givens: readonly Entity<unknown>[], retries: number) =>
    Effect.gen(function* () {
      const prepared = yield* Effect.forEach(givens, (given) =>
        preparePut(given),
      );
      const newest = new Map<string, number>();
      prepared.forEach(({ op, entity }, index) => {
        const held = newest.get(op.target);
        if (
          held === undefined ||
          (prepared[held] as (typeof prepared)[number]).entity.meta._u <
            entity.meta._u
        )
          newest.set(op.target, index);
      });
      const chosen = [...newest.values()].sort((a, b) => a - b);
      const written = new Set<number>();
      for (let start = 0; start < chosen.length; start += 100) {
        const chunk = chosen.slice(start, start + 100);
        const results = yield* transactWithRetry(
          chunk.map(
            (index) => (prepared[index] as (typeof prepared)[number]).op,
          ),
          retries,
        );
        chunk.forEach((index, position) => {
          if (results[position] !== null) written.add(index);
        });
      }
      return prepared.map(({ entity }, index): PutResult<EntityValue<S>> => ({
        status: written.has(index) ? 'written' : 'skipped',
        entity,
      }));
    });

  const runOne = (operation: string, op: TransactOp<Name, EntityValue<S>>) =>
    Effect.gen(function* () {
      const current = op.readsCurrent ? yield* readItem(op.key, true) : null;
      const version = yield* nextUlid;
      const applied = yield* op.apply(current, version);
      const contract = (yield* service).contract;
      // Once written it is broadcast, even if interrupted in between.
      yield* contract.writeItem(applied.write).pipe(
        Effect.mapError((error) => {
          if (operation === 'insert' && error instanceof ConditionFailure)
            return new DatabaseError({
              reason: new ItemAlreadyExists({ entity: definition.name }),
            });
          return dbError(operation, error as ContractFailure, definition.name);
        }),
        Effect.tap(() => broadcast(applied.entity)),
        Effect.uninterruptible,
      );
      return applied.entity as Entity<EntityValue<S>>;
    });

  const runWithRetry = (
    operation: string,
    op: TransactOp<Name, EntityValue<S>>,
    retries: number,
  ) =>
    Effect.gen(function* () {
      for (let attempt = 0; ; attempt++) {
        const result = yield* runOne(operation, op).pipe(Effect.result);
        if (result._tag === 'Success') return result.success;
        if (
          result.failure.reason._tag !== 'ConditionFailed' ||
          attempt >= retries
        )
          return yield* Effect.fail(result.failure);
      }
    });
  const spanned =
    (op: string, key?: EntityKey<S, Pk>) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.withSpan(effect, `StdTable.${op}`, {
        attributes: { entity: definition.name, ...key },
      });
  const tx = Object.freeze({
    insert: insertOp,
    put: (given: Entity<unknown>) =>
      preparePut(given).pipe(Effect.map(({ op }) => op)),
    update: (
      key: EntityKey<S, Pk>,
      update: UpdateInput<S>,
      options?: WriteOptions<EntityValue<S>>,
    ) => updateOp('updateOp', key, update, options),
    delete: (key: EntityKey<S, Pk>, options?: WriteOptions<EntityValue<S>>) =>
      updateOp('deleteOp', key, {}, options),
    restore: (key: EntityKey<S, Pk>, options?: WriteOptions<EntityValue<S>>) =>
      updateOp('restoreOp', key, {}, options),
    check: getAndCheckOp,
    unchanged: (entity: Entity<EntityValue<S>>) =>
      conditionOp(valueReader(entity.value), {
        kind: 'updated',
        value: entity.meta._u,
      }),
    exists: (key: EntityKey<S, Pk>) =>
      conditionOp(keyOf(key), { kind: 'exists' }),
    notExists: (key: EntityKey<S, Pk>) =>
      conditionOp(keyOf(key), { kind: 'not-exists' }),
  });

  const danger = Object.freeze({
    hardDelete: (
      key: EntityKey<S, Pk>,
      _confirmation: 'I KNOW WHAT I AM DOING',
    ) =>
      Effect.gen(function* () {
        const existing = yield* read(key);
        if (existing === null)
          return yield* failReason(
            new NoItemToUpdate({ entity: definition.name }),
          );
        const contract = (yield* service).contract;
        yield* contract
          .hardDeleteItem(derivedKey(definition, keyOf(key)))
          .pipe(
            Effect.mapError((error) =>
              dbError('hardDelete', error as ContractFailure, definition.name),
            ),
          );
        const deleted: Entity<EntityValue<S>> = {
          value: existing.value as EntityValue<S>,
          meta: { ...existing.meta, _d: true },
        };
        yield* broadcast(deleted);
        return deleted;
      }).pipe(spanned('hardDelete', key)),
    removeAllItems: (_confirmation: 'I KNOW WHAT I AM DOING') =>
      Effect.gen(function* () {
        const contract = (yield* service).contract;
        const itemsDeleted = yield* contract
          .hardDeleteEntityItems(definition.name)
          .pipe(
            Effect.mapError((error) =>
              dbError(
                'dangerouslyRemoveAllItems',
                error as ContractFailure,
                definition.name,
              ),
            ),
          );
        return { itemsDeleted };
      }),
  });

  const entity = Object.freeze({
    meta: definition,
    tx,
    danger,
    get: (key: EntityKey<S, Pk>, options?: { excludeDeleted?: boolean }) =>
      read(key).pipe(
        Effect.map((result) =>
          options?.excludeDeleted && result?.meta._d ? null : result,
        ),
        spanned('get', key),
      ),
    insert: (value: InsertValue<S>) =>
      insertOp(value).pipe(
        Effect.flatMap((op) => runOne('insert', op)),
        spanned('insert'),
      ),
    put: (
      input: Entity<unknown> | readonly Entity<unknown>[],
      options?: PutOptions,
    ) =>
      Array.isArray(input)
        ? putMany(
            input as readonly Entity<unknown>[],
            options?.retries ?? 3,
          ).pipe(spanned('put'))
        : putOne(input as Entity<unknown>, options?.retries ?? 3).pipe(
            spanned('put'),
          ),
    getAndUpdate: (
      key: EntityKey<S, Pk>,
      update: UpdateInput<S>,
      options?: WriteOptions<EntityValue<S>> & { retries?: number },
    ) =>
      updateOp('updateOp', key, update, options).pipe(
        Effect.flatMap((op) =>
          runWithRetry('getAndUpdate', op, options?.retries ?? 3),
        ),
        spanned('getAndUpdate', key),
      ),
    delete: (key: EntityKey<S, Pk>, options?: WriteOptions<EntityValue<S>>) =>
      updateOp('deleteOp', key, {}, options).pipe(
        Effect.flatMap((op) => runOne('delete', op)),
        spanned('delete', key),
      ),
    restore: (key: EntityKey<S, Pk>, options?: WriteOptions<EntityValue<S>>) =>
      updateOp('restoreOp', key, {}, options).pipe(
        Effect.flatMap((op) => runOne('restore', op)),
        spanned('restore', key),
      ),
    query: (
      patternName: keyof Patterns & string,
      input: JsonObject,
      options?: QueryOptions<EntityValue<S>>,
    ) =>
      Effect.withSpan(
        queryEntity(definition, patternName, input, options, reads.consistent),
        'StdTable.query',
        {
          attributes: { entity: definition.name, pattern: patternName },
        },
      ),
    subscribe: (filter?: Partial<EntityValue<S>>) =>
      subscribe<EntityValue<S>>(definition.name, filter).pipe(
        Stream.withSpan('StdTable.subscribe', {
          attributes: { entity: definition.name },
        }),
      ),
  });
  return entity as unknown as KeyedEntity<Name, S, Pk, Patterns>;
};
