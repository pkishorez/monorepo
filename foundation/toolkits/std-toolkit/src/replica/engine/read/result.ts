import { Schema } from 'effect';
import type { ReplicaFailure } from '../../shared/define/index.js';
import type { ScopeState } from '../shared/instance/index.js';

type Codec<T> = Schema.Codec<T, unknown, never, never>;

/**
 * What a read dying came to, in place of its typed error: a defect, a thrown
 * error or a rejected promise, as its message.
 */
export const QueryDefect = Schema.TaggedStruct('QueryDefect', {
  message: Schema.String,
});
export type QueryDefect = typeof QueryDefect.Type;

/**
 * What a reader of outside data is set: TanStack Query's `status` and
 * `fetchStatus` in one union.
 *
 * `Pending` is a `data` entry's `initial`. A `Failure`'s error is the read's
 * own, or `D`, what a defect came to: a `QueryDefect`, or `never` for a read
 * that turns every defect into its own error, as a Read does.
 */
export type QueryResult<A, E = never, D = QueryDefect> =
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success';
      readonly value: A;
      /** Loading again behind it. */
      readonly fetching: boolean;
      /** A placeholder, not an answer. */
      readonly placeholder: boolean;
      readonly stale: boolean;
      /** When it arrived, in milliseconds since the epoch; 0 for a placeholder. */
      readonly at: number;
    }
  | {
      readonly _tag: 'Failure';
      readonly error: E | D;
      /** The last answer, if any. */
      readonly value: A | null;
      /** Trying again. */
      readonly fetching: boolean;
      /** How many tries in a row failed, defects counted. */
      readonly failures: number;
    };

/**
 * The Schema of a read's results, from its success and error Schemas, so a
 * result can be kept in a Snapshot.
 *
 * A `Failure`'s error is the read's own or a `QueryDefect`; with `{ defects:
 * false }`, its own alone.
 */
function schema<A, E = never>(
  success: Codec<A>,
  error?: Codec<E>,
): Codec<QueryResult<A, E>>;
function schema<A, E>(
  success: Codec<A>,
  error: Codec<E>,
  options: { readonly defects: false },
): Codec<QueryResult<A, E, never>>;
function schema(
  success: Codec<unknown>,
  error?: Codec<unknown>,
  options?: { readonly defects: false },
): Codec<unknown> {
  const failed: Schema.Top =
    options?.defects === false
      ? (error ?? Schema.Never)
      : error
        ? Schema.Union([error, QueryDefect])
        : QueryDefect;
  return Schema.TaggedUnion({
    Pending: {},
    Success: {
      value: success,
      fetching: Schema.Boolean,
      placeholder: Schema.Boolean,
      stale: Schema.Boolean,
      at: Schema.Number,
    },
    Failure: {
      error: failed,
      value: Schema.NullOr(success),
      fetching: Schema.Boolean,
      failures: Schema.Number,
    },
  }) as unknown as Codec<unknown>;
}

/** A read's answer as one union: `schema(success, error)` builds its Schema. */
export const QueryResult = { schema };

/** What a Read sets: its rows, or why it has none yet. */
export type ReadResult<Row> = QueryResult<
  ReadonlyArray<Row>,
  ReplicaFailure,
  never
>;

const fresh = (scope: ScopeState) => {
  const checkedAt = scope.cursor?.checkedAt ?? null;
  if (checkedAt === null) return false;
  return checkedAt >= scope.openedAt || scope.elsewhere;
};

const fetched = (scope: ScopeState) => scope.gate || scope.elsewhere;

const failure = <Row>(
  message: string,
  value: ReadonlyArray<Row> | null,
  fetching: boolean,
  failures: number,
): ReadResult<Row> => ({
  _tag: 'Failure',
  error: { _tag: 'ReplicaFailure', message },
  value,
  fetching,
  failures,
});

export const resultOf = <Row>(read: {
  readonly rows: ReadonlyArray<Row>;
  readonly scopes: ReadonlyArray<ScopeState>;
  readonly openedAt: number;
  readonly failed: string | null;
  readonly closed: string | null;
}): ReadResult<Row> => {
  const { rows } = read;
  if (read.closed !== null) return failure(read.closed, null, false, 1);
  if (read.failed !== null) return failure(read.failed, rows, false, 1);
  const unread = read.scopes.find(({ unread }) => unread !== null);
  if (unread !== undefined) return failure(unread.unread!, rows, false, 1);
  const scopes = read.scopes.filter(({ syncs }) => syncs);
  const failing = scopes.filter(({ cursor }) => cursor?.problem);
  if (failing.length > 0)
    return failure(
      failing[0]!.cursor!.problem!,
      rows,
      failing.some(fetched),
      Math.max(...failing.map(({ cursor }) => cursor!.failures)),
    );
  const neverSynced = scopes.some(
    ({ cursor }) => (cursor?.checkedAt ?? null) === null,
  );
  if (rows.length === 0 && neverSynced) return { _tag: 'Pending' };
  const behind = scopes.filter((scope) => !fresh(scope));
  const checked = scopes.map(({ cursor }) => cursor?.checkedAt ?? 0);
  return {
    _tag: 'Success',
    value: rows,
    fetching: behind.some(fetched),
    placeholder: false,
    stale: behind.length > 0,
    at: checked.length === 0 ? read.openedAt : Math.min(...checked),
  };
};
