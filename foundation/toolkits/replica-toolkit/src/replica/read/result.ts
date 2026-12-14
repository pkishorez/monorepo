import { Schema } from 'effect';
import type {
  ReplicaResult as Result,
  SyncStatus,
} from '../../contract/index.js';

type Codec<T> = Schema.Codec<T, unknown, never, never>;

export const ReplicaSyncError = Schema.TaggedStruct('ReplicaSyncError', {
  message: Schema.String,
});
export type ReplicaSyncError = typeof ReplicaSyncError.Type;

export type ReplicaResult<A, E = ReplicaSyncError> = Result<A, E>;

const messageOf = (error: unknown): string => {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const { message, _tag } = error as {
      readonly message?: unknown;
      readonly _tag?: unknown;
    };
    if (typeof message === 'string' && message !== '') return message;
    if (typeof _tag === 'string') return _tag;
  }
  return String(error);
};

const syncErrorOf = (error: unknown): ReplicaSyncError => ({
  _tag: 'ReplicaSyncError',
  message: messageOf(error),
});

export const resultSchema = (
  success: Codec<unknown>,
  error: Codec<unknown> | undefined,
): Codec<unknown> =>
  Schema.TaggedUnion({
    Pending: {},
    Success: {
      value: success,
      fetching: Schema.Boolean,
      stale: Schema.Boolean,
      paused: Schema.Boolean,
      hasOlder: Schema.Boolean,
      loadingOlder: Schema.Boolean,
      at: Schema.Number,
    },
    Failure: {
      error:
        error === undefined
          ? ReplicaSyncError
          : Schema.Union([error, ReplicaSyncError]),
      value: Schema.NullOr(success),
      fetching: Schema.Boolean,
      failures: Schema.Number,
    },
  }) as unknown as Codec<unknown>;

function schema<A>(success: Codec<A>): Codec<ReplicaResult<A>>;
function schema<A, E>(
  success: Codec<A>,
  error: Codec<E>,
): Codec<ReplicaResult<A, E | ReplicaSyncError>>;
function schema(
  success: Codec<unknown>,
  error?: Codec<unknown>,
): Codec<unknown> {
  return resultSchema(success, error);
}

const pending: ReplicaResult<never, never> = { _tag: 'Pending' };

const errorFrom =
  <E>(error: Codec<E> | undefined) =>
  (cause: unknown): E | ReplicaSyncError => {
    if (error !== undefined && Schema.is(Schema.toType(error))(cause))
      return cause;
    return syncErrorOf(cause);
  };

const of = <A, E = ReplicaSyncError>(
  value: A,
  status: SyncStatus,
  options: {
    readonly empty: boolean;
    readonly error?: (cause: unknown) => E;
  },
): ReplicaResult<A, E> => {
  if (!status.loaded) return pending;
  if (status.failures > 0 && status.error !== null) {
    const toError = options.error ?? (syncErrorOf as (cause: unknown) => E);
    return {
      _tag: 'Failure',
      error: toError(status.error),
      value: options.empty && !status.synced ? null : value,
      fetching: status.fetching,
      failures: status.failures,
    };
  }
  if (options.empty && status.syncs && !status.synced) return pending;
  return {
    _tag: 'Success',
    value,
    fetching: status.fetching,
    stale: status.stale,
    paused: status.paused,
    hasOlder: status.hasOlder,
    loadingOlder: status.loadingOlder,
    at: status.at,
  };
};

export const ReplicaResult = { schema, pending, of, errorFrom };
