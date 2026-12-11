import { Effect, Stream } from 'effect';
import { nextUlid, type SingletonEntity } from '../../../core/index.js';
import type { AnyUnkeyedESchema } from '../../../eschema/index.js';
import type { DatabaseError } from '../error/index.js';
import { CheckRefused, NoItemToUpdate } from '../error/index.js';
import {
  StdTableService,
  type ContractFailure,
  type StoredItem,
} from '../contract/index.js';
import type { SingleEntityDefinition } from '../definition/index.js';
import type {
  CheckOp,
  SingleEntity,
  SingleUpdateInput,
  WriteOptions,
  TransactOp,
} from './entity.js';
import { broadcast, dbError, failReason, subscribe } from './effects.js';
import { fromStoredSingle, toStoredSingle, singleKey } from './storage.js';

export const makeSingleEntity = <
  Name extends string,
  S extends AnyUnkeyedESchema,
>(
  definition: SingleEntityDefinition<Name, S>,
  reads: { readonly consistent?: boolean } = {},
): SingleEntity<Name, S> => {
  const service = StdTableService(definition.table.logicalName);
  const key = singleKey(definition.name);
  const absent = () =>
    ({
      value: definition.defaultValue,
      meta: {
        _e: definition.name,
        _v: definition.schema.latestVersion,
        _u: '',
      },
    }) as SingletonEntity<S['Type']>;
  const readRaw = (consistent?: boolean) =>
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
  const decodeCurrent = (item: StoredItem | null) =>
    item === null
      ? Effect.succeed(absent())
      : fromStoredSingle(definition.schema, item);
  const read = readRaw(reads.consistent).pipe(Effect.flatMap(decodeCurrent));

  const put = (
    value: S['Type'],
    current: SingletonEntity<S['Type']>,
    version: string,
    lastWriteWins: boolean | undefined,
  ) =>
    Effect.gen(function* () {
      const encoded = yield* toStoredSingle(
        definition.schema,
        value,
        definition.name,
      );
      const item: StoredItem = {
        ...key,
        meta: { _e: definition.name, _u: version, _d: false },
        data: encoded.value,
        keys: {},
      };
      return {
        write: {
          kind: 'put' as const,
          item,
          ...(lastWriteWins
            ? {}
            : {
                condition:
                  current.meta._u === ''
                    ? ({ kind: 'not-exists' } as const)
                    : ({ kind: 'updated', value: current.meta._u } as const),
              }),
        },
        entity: {
          value,
          meta: { _e: definition.name, _v: encoded.meta._v, _u: version },
        } as SingletonEntity<S['Type']>,
      };
    });

  const makeOp = (
    resolve: (
      current: SingletonEntity<S['Type']>,
      version: string,
    ) => Effect.Effect<
      {
        readonly write: { readonly kind: 'put' };
        readonly entity: SingletonEntity<S['Type']>;
      },
      DatabaseError
    >,
  ) =>
    Effect.sync(
      () =>
        ({
          tableName: definition.table.logicalName,
          entityName: definition.name,
          key,
          target: `${key.pk}\0${key.sk}`,
          readsCurrent: true,
          operationKind: 'singleUpdateOp',
          apply: (current: StoredItem | null, version: string) =>
            decodeCurrent(current).pipe(
              Effect.flatMap((decoded) => resolve(decoded, version)),
            ),
        }) as unknown as TransactOp<Name, S['Type']>,
    );

  const updateOp = (
    update: SingleUpdateInput<S>,
    options?: WriteOptions<S['Type']> & { requireExisting?: boolean },
  ) =>
    makeOp((current, version) =>
      Effect.gen(function* () {
        if (options?.requireExisting && current.meta._u === '')
          return yield* failReason(
            new NoItemToUpdate({ entity: definition.name }),
          );
        if (
          options?.check !== undefined &&
          options.check(current.value) !== true
        )
          return yield* failReason(
            new CheckRefused({ entity: definition.name }),
          );
        const partial =
          typeof update === 'function' ? update(current.value) : update;
        return yield* put(
          { ...current.value, ...partial },
          current,
          version,
          options?.lastWriteWins,
        );
      }),
    );

  const replaceOp = (value: S['Type'], options?: { lastWriteWins?: boolean }) =>
    makeOp((current, version) =>
      put(value, current, version, options?.lastWriteWins),
    );

  const runOne = (op: TransactOp<Name, S['Type']>) =>
    Effect.gen(function* () {
      const current = op.readsCurrent ? yield* readRaw(true) : null;
      const version = yield* nextUlid;
      const applied = yield* op.apply(current, version);
      const contract = (yield* service).contract;
      // Once written it is broadcast, even if interrupted in between.
      yield* contract.writeItem(applied.write).pipe(
        Effect.mapError((error) =>
          dbError('single.put', error as ContractFailure, definition.name),
        ),
        Effect.tap(() =>
          broadcast(applied.entity as SingletonEntity<S['Type']>),
        ),
        Effect.uninterruptible,
      );
      return applied.entity as SingletonEntity<S['Type']>;
    });

  const runWithRetry = (op: TransactOp<Name, S['Type']>, retries = 3) =>
    Effect.gen(function* () {
      for (let attempt = 0; ; attempt++) {
        const result = yield* runOne(op).pipe(Effect.result);
        if (result._tag === 'Success') return result.success;
        if (
          result.failure.reason._tag !== 'ConditionFailed' ||
          attempt >= retries
        )
          return yield* Effect.fail(result.failure);
      }
    });

  const spanned =
    (op: string) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.withSpan(effect, `StdTable.${op}`, {
        attributes: { entity: definition.name },
      });

  const tx = Object.freeze({
    update: (input: SingleUpdateInput<S>, options?: WriteOptions<S['Type']>) =>
      updateOp(input, { ...options, requireExisting: true }),
    unchanged: (entity: SingletonEntity<S['Type']>) =>
      Effect.sync((): CheckOp<Name> => ({
        tableName: definition.table.logicalName,
        entityName: definition.name,
        key,
        target: `${key.pk}\0${key.sk}`,
        readsCurrent: false,
        operationKind: 'checkOp',
        apply: () =>
          Effect.succeed({
            write: {
              kind: 'check' as const,
              key,
              condition:
                entity.meta._u === ''
                  ? ({ kind: 'not-exists' } as const)
                  : ({ kind: 'updated', value: entity.meta._u } as const),
            },
            entity: null,
          }),
      })),
  });

  return Object.freeze({
    meta: definition,
    tx,
    get: () => read.pipe(spanned('get')),
    set: (value: S['Type']) =>
      replaceOp(value, { lastWriteWins: true }).pipe(
        Effect.flatMap((op) => runOne(op)),
        spanned('set'),
      ),
    getAndUpdate: (
      input: SingleUpdateInput<S>,
      options?: WriteOptions<S['Type']> & { retries?: number },
    ) =>
      updateOp(input, options).pipe(
        Effect.flatMap((op) => runWithRetry(op, options?.retries ?? 3)),
        spanned('getAndUpdate'),
      ),
    reset: () =>
      replaceOp(definition.defaultValue).pipe(
        Effect.flatMap((op) => runWithRetry(op)),
        spanned('reset'),
      ),
    subscribe: (filter?: Partial<S['Type']>) =>
      subscribe<S['Type']>(definition.name, filter).pipe(
        Stream.withSpan('StdTable.subscribe', {
          attributes: { entity: definition.name },
        }),
      ),
  }) as unknown as SingleEntity<Name, S>;
};
