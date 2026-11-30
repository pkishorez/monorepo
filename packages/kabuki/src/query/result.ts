import { Schema } from 'effect';

/** A Schema Kabuki can read without Capabilities and at once. */
export type Codec<T> = Schema.Codec<T, unknown, never, never>;

/**
 * What the Query cache holds for one key, as a reader is set it: TanStack
 * Query's `status` and `fetchStatus` in one union. `Pending` is only ever a
 * `data` entry's `initial`: a read never sets it.
 */
export type QueryResult<A, E = never> =
  /** No value yet for this key. */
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
      readonly error: E;
      /** The last answer, if any. */
      readonly value: A | null;
      /** Trying again. */
      readonly fetching: boolean;
      /** How many tries in a row failed. */
      readonly failures: number;
    };

/**
 * The Schema of a Query's results, from its success and error Schemas, so a
 * result can be kept in a Snapshot. With no error Schema, a `Failure` never
 * decodes.
 */
const schema = <A, E = never>(
  success: Codec<A>,
  error?: Codec<E>,
): Codec<QueryResult<A, E>> =>
  Schema.TaggedUnion({
    Pending: {},
    Success: {
      value: success,
      fetching: Schema.Boolean,
      placeholder: Schema.Boolean,
      stale: Schema.Boolean,
      at: Schema.Number,
    },
    Failure: {
      error: error ?? Schema.Never,
      value: Schema.NullOr(success),
      fetching: Schema.Boolean,
      failures: Schema.Number,
    },
  }) as unknown as Codec<QueryResult<A, E>>;

/** A Query's answer as one union: `schema(success, error)` builds its Schema. */
export const QueryResult = { schema };
