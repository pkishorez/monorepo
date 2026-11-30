import { Schema } from 'effect';

/** A Schema Kabuki can read without Capabilities and at once. */
export type Codec<T> = Schema.Codec<T, unknown, never, never>;

/**
 * What a Query's `run` dying came to, in place of its typed error: a
 * defect, a thrown error or a rejected promise, as its message.
 */
export const QueryDefect = Schema.TaggedStruct('QueryDefect', {
  message: Schema.String,
});
export type QueryDefect = typeof QueryDefect.Type;

/**
 * What the Query cache holds for one key, as a reader is set it: TanStack
 * Query's `status` and `fetchStatus` in one union. `Pending` is a `data`
 * entry's `initial`, and what a read sets after `QueryCache.clear()`; a new
 * key with nothing kept never sets it. A `Failure`'s error is the Query's
 * own, or `D`, what a defect in its `run` came to: a `QueryDefect`, or
 * `never` for a Query whose `run` turns every defect into its own error, as
 * a page's does.
 */
export type QueryResult<A, E = never, D = QueryDefect> =
  /** No value yet for this key, or none since the cache was cleared. */
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success';
      readonly value: A;
      /** Loading again behind it. */
      readonly fetching: boolean;
      /** The Query's placeholder, not an answer. */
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
 * The Schema of a Query's results, from its success and error Schemas, so a
 * result can be kept in a Snapshot. A `Failure`'s error is the Query's own
 * or a `QueryDefect`; with `{ defects: false }`, its own alone.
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

/** A Query's answer as one union: `schema(success, error)` builds its Schema. */
export const QueryResult = { schema };
