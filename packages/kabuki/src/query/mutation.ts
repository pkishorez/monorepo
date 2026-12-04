import type { Effect } from 'effect';
import { QueryCache } from './cache.ts';
import type { QueryPatch } from './query.ts';

/*
 * A Mutation: one write, as an Effect, so it runs inside a Command, a Worker
 * or another Effect, and adds nothing an Actor must learn. Run, it lays its
 * `optimistic` patches over the cache at once, its own layer, so every
 * reader of those keys shows them; runs `run`; and on success reloads every
 * key its `invalidates` tags name that is being read, taking its patch off
 * each as the answer lands. A key it patched that no tag names keeps the
 * patch, folded into its answer. On a failure or an interruption it takes
 * its patches off at once.
 *
 * The reloads run in the cache, not in the Mutation: it ends with its own
 * answer, and the Actor that asked moves on.
 */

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
 * One write, as an Effect. `make` takes its name, the Effect that writes,
 * the patches it lays while it runs and the tags it makes old:
 * `SaveNotes({ id, notes })`.
 */
export const Mutation = { make };
