import type { Effect, Queue, Scope } from 'effect';
import type { Held } from './definition/index.ts';

/**
 * What became of a Message an Operation, a Worker, a Provide, or code outside
 * the tree, Sent: `handled` by a rule, `ignored` with none for it in its State,
 * `queued` behind one being played, or `refused`, with the Runtime stopped, its
 * Instance gone, or the Message not matching its Schema.
 */
export type Sent = 'handled' | 'ignored' | 'queued' | 'refused';

/**
 * What an Instance's own work holds of it: Workers, Provides and Operations.
 *
 * Sends go only to this Instance; `get` and `changes` are always current.
 */
export interface Self<Model, State, Msg, Props = void, D = {}> {
  readonly id: string;
  /** Send the Instance a Message, and say what became of it. */
  readonly send: (message: Msg) => Effect.Effect<Sent>;
  /** What it holds now: its Model, State, Props and data. */
  readonly get: Effect.Effect<Held<Model, State, Props, D>>;
  /**
   * A Queue of what it holds now, then each time a Message, a value set, or the
   * parent changes it, until its Scope closes.
   *
   * As a Stream: `Stream.unwrap(Effect.map(self.changes, Stream.fromQueue))`.
   */
  readonly changes: Effect.Effect<
    Queue.Dequeue<Held<Model, State, Props, D>>,
    never,
    Scope.Scope
  >;
  /**
   * Wait until what it holds passes `test`, read now and after every change:
   * what it holds then, narrowed as the test narrows it.
   *
   * It waits as long as the work it runs in: bound it with `Effect.timeout`.
   */
  readonly until: {
    <N extends Held<Model, State, Props, D>>(
      test: (held: Held<Model, State, Props, D>) => held is N,
    ): Effect.Effect<N>;
    (
      test: (held: Held<Model, State, Props, D>) => boolean,
    ): Effect.Effect<Held<Model, State, Props, D>>;
  };
  /**
   * The app's Time now, in milliseconds: the clock Messages are stamped with,
   * carried on from its Snapshot's Time when a Runtime is made or follows one,
   * and standing still while it is stopped.
   *
   * A Worker that waits until a Time in the Model sleeps for `that - now`, so
   * it waits only what is left when it starts again on a resume or a fork.
   */
  readonly now: Effect.Effect<number>;
}
