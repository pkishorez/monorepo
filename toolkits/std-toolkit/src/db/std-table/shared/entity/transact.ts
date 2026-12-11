import { Effect } from 'effect';
import {
  nextUlid,
  type Entity,
  type SingletonEntity,
} from '../../../../core/index.js';
import {
  DatabaseError,
  DuplicateTransactionTarget,
  ForeignTransactionItem,
  TransactFailed,
  type TransactOutcomeStatus,
  TransactionTooLarge,
} from './error.js';
import {
  ConditionFailure,
  StdTableService,
  type ContractFailure,
  type TransactItem,
} from '../table-contract/index.js';
import { broadcast, dbError, failReason } from './effects.js';
import type { AnyTransactOp } from './entity.js';

type AnyEntity = Entity<object> | SingletonEntity<object>;

const READ_CONCURRENCY = 12;

/** A database-evaluated condition kind, as the status the caller acts on. */
const conditionStatus = (detail: string | undefined): TransactOutcomeStatus =>
  detail === 'updated' ? 'stale' : 'missing';

const transactFailed = (
  ops: readonly AnyTransactOp<string>[],
  failure: ContractFailure,
) => {
  if (!(failure instanceof ConditionFailure))
    return dbError('transact', failure);
  return new DatabaseError({
    reason: new TransactFailed({
      operations: ops.map((op, index) => {
        const outcome = failure.outcomes?.[index];
        return {
          status:
            outcome === undefined || outcome.status === 'not-evaluated'
              ? ('not-evaluated' as const)
              : outcome.status === 'passed'
                ? ('passed' as const)
                : conditionStatus(outcome.detail),
          ...(outcome?.detail === undefined ? {} : { detail: outcome.detail }),
          op,
        };
      }),
    }),
  });
};

/** An op refusing before submission: nothing was submitted, so no other op's condition was checked. */
const refusedAt = (
  ops: readonly AnyTransactOp<string>[],
  index: number,
  reason: DatabaseError['reason'],
) => {
  const status: TransactOutcomeStatus =
    reason._tag === 'CheckRefused' ? 'refused' : 'missing';
  return new DatabaseError({
    reason: new TransactFailed({
      operations: ops.map((op, position) => ({
        status: position === index ? status : ('not-evaluated' as const),
        ...(position === index ? { detail: reason._tag } : {}),
        op,
      })),
    }),
  });
};

const REFUSAL_TAGS = new Set([
  'CheckRefused',
  'NoItemToUpdate',
  'NoItemToCheck',
  'ItemAlreadyExists',
]);

/**
 * Applies at most 100 ops on one StdTable atomically: reads what they need,
 * asks each for its write, submits them, then broadcasts what was written.
 * Each op's Entity, or `null`, in the order given.
 */
export const transactOps = (
  logicalName: string,
  ops: readonly AnyTransactOp<string>[],
) =>
  Effect.gen(function* () {
    if (ops.length === 0) return [] as readonly (AnyEntity | null)[];
    if (ops.length > 100)
      return yield* failReason(
        new TransactionTooLarge({ count: ops.length, maximum: 100 }),
      );
    const targets = new Set<string>();
    for (const op of ops) {
      if (op.tableName !== logicalName)
        return yield* failReason(
          new ForeignTransactionItem({
            expectedTable: logicalName,
            actualTable: op.tableName,
          }),
        );
      if (targets.has(op.target))
        return yield* failReason(
          new DuplicateTransactionTarget({ target: op.target }),
        );
      targets.add(op.target);
    }
    const contract = (yield* StdTableService(logicalName)).contract;
    const current = yield* Effect.forEach(
      ops,
      (op) =>
        op.readsCurrent
          ? contract
              .getItem(op.key, { consistent: true })
              .pipe(
                Effect.mapError((error) =>
                  dbError('transact', error as ContractFailure),
                ),
              )
          : Effect.succeed(null),
      { concurrency: READ_CONCURRENCY },
    );
    const version = yield* nextUlid;
    const applied: Array<{
      readonly write: TransactItem;
      readonly entity: AnyEntity | null;
    }> = [];
    for (let index = 0; index < ops.length; index++) {
      const op = ops[index] as AnyTransactOp<string>;
      const result = yield* (
        op.apply(current[index] ?? null, version) as Effect.Effect<
          {
            readonly write: TransactItem;
            readonly entity: AnyEntity | null;
          },
          DatabaseError
        >
      ).pipe(Effect.result);
      if (result._tag === 'Failure') {
        if (!REFUSAL_TAGS.has(result.failure.reason._tag))
          return yield* Effect.fail(result.failure);
        return yield* Effect.fail(refusedAt(ops, index, result.failure.reason));
      }
      applied.push(result.success);
    }
    // One write per op, in order, so a positional outcome report lines up.
    // Once written it is broadcast, even if interrupted in between.
    yield* contract.transactWriteItems(applied.map(({ write }) => write)).pipe(
      Effect.mapError((error) => transactFailed(ops, error as ContractFailure)),
      Effect.tap(() =>
        Effect.forEach(
          applied,
          ({ entity }) => (entity === null ? Effect.void : broadcast(entity)),
          { discard: true },
        ),
      ),
      Effect.uninterruptible,
    );
    return applied.map(({ entity }) => entity);
  });
