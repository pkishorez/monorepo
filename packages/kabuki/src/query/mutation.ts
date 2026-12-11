import type { Effect } from 'effect';
import { QueryCache } from './cache.ts';
import type { QueryPatch } from './query.ts';

/** What `Mutation.make` takes, besides its name. */
export interface MutationOptions<Args, A, E, R> {
  /** The write. */
  readonly run: (args: Args) => Effect.Effect<A, E, R>;
  /** The patches every reader sees while it runs, each from a Query's `patch`. */
  readonly optimistic?: (args: Args) => ReadonlyArray<QueryPatch>;
  /** The tags whose keys load again once it succeeds. */
  readonly invalidates?: (args: Args) => ReadonlyArray<string>;
}

/** One write, as `Mutation.make` gives it: a function from its args to an Effect. */
export interface Mutation<Args, A, E = never, R = never> {
  (args: Args): Effect.Effect<A, E, R | QueryCache>;
  /** Its name. */
  readonly name: string;
}

const make = <Args, A, E = never, R = never>(
  name: string,
  options: MutationOptions<Args, A, E, R>,
): Mutation<Args, A, E, R> =>
  Object.defineProperty(
    (args: Args) =>
      QueryCache.use((cache) =>
        cache.optimistic({
          patches: options.optimistic?.(args) ?? [],
          run: options.run(args),
          invalidates: () => options.invalidates?.(args) ?? [],
        }),
      ),
    'name',
    { value: name },
  );

/**
 * One write, as an Effect.
 *
 * `make` takes its name, the Effect that writes, the patches it lays while it
 * runs and the tags it makes old: `SaveNotes({ id, notes })`.
 */
export const Mutation = { make };
