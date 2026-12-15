import type { Effect } from 'effect';
import type {
  ActorOf,
  AnyActor,
  AnyHeld,
  ChildAs,
  KidsIn,
  Only,
  OperationAs,
  OperationsIn,
  Sent,
  Tagged,
  Types,
} from '../../actor/index.ts';
import type { Instance, Path } from '../../snapshot/index.ts';
import type { From } from '../../snapshot/index.ts';
import type { Answering, Stopped, WorkerStatus } from './effects/index.ts';
import type { Tried } from './update.ts';

/**
 * One live Instance: it holds its own Model, State, Props, data and Children,
 * and is what a Message is handed to.
 *
 * Narrowed by its current State: `_tag` repeats the State's tag at the top so a
 * check on it narrows `state` and `children` together. Of no Actor in
 * particular, it is any Actor's.
 */
export type LiveInstance<A> = [Types<A>] extends [never]
  ? LiveInstance<AnyActor>
  : Typed<A>;

type Typed<A> = {
  [T in Types<A>['state']['_tag']]: {
    readonly _tag: T;
    /** Where it lives in the tree: fixed when it is made. */
    readonly path: Path<A>;
    /** Its key, if it is a keyed Child. */
    readonly key?: string;
    readonly model: Types<A>['model'];
    readonly state: Only<Types<A>['state'], T>;
    /** What its parent hands it now. */
    readonly props: Types<A>['props'];
    /** Each data entry, as its status and value now. */
    readonly data: Types<A>['data'];
    /** Its Children, by reference: the same objects for as long as they live. */
    readonly children: {
      readonly [K in keyof KidsIn<A, T>]: ChildAs<
        KidsIn<A, T>[K],
        LiveInstance<ActorOf<KidsIn<A, T>[K]>>
      >;
    };
    /**
     * Its Child of the `each` slot `slot` with key `key`, the one
     * `children[slot]` holds under it; none if that slot is not in its
     * State now, or no Child has that key.
     */
    child<K extends EachSlot<A>>(
      slot: K,
      key: string,
    ): (LiveInstance<EachActor<A, K>> & { readonly key: string }) | undefined;
    /** What its Workers are doing now. */
    readonly workers: ReadonlyArray<WorkerStatus>;
    /** The Operations it answers, in every State. */
    readonly operations: {
      readonly [K in keyof OperationsIn<A>]: OperationAs<
        OperationsIn<A>[K],
        Stopped
      >;
    };
    /**
     * Whether it is gone from the tree, or the Runtime was let go.
     *
     * Nothing Sent to it arrives. A Child made again under the same Path is
     * another Instance; this one stays stopped.
     */
    readonly stopped: boolean;
    /**
     * Send it a Message, from outside the tree unless `from` says otherwise,
     * and say what became of it: `handled` by a rule, `ignored` with no
     * rule for it in this State, `queued` behind a Message being played, or
     * `refused` once it has stopped, while the Runtime is stopped or a
     * Snapshot Runtime, or when the Message does not match its Schema.
     */
    send(message: Types<A>['message'], from?: From): Sent;
    /**
     * What a Message would do if it were Sent now, worked out from what it
     * holds: nothing is written, Sent or run.
     */
    try(message: Types<A>['message']): Tried<Types<A>['model']>;
    /**
     * Wait until it passes `test`, read now, each time it changes and each
     * time the Mailbox is empty: the Instance, narrowed as the test narrows
     * it, or `Stopped` once it has stopped first.
     */
    until<N extends LiveInstance<A>>(
      test: (instance: LiveInstance<A>) => instance is N,
    ): Effect.Effect<N, Stopped>;
    until(
      test: (instance: LiveInstance<A>) => boolean,
    ): Effect.Effect<LiveInstance<A>, Stopped>;
    /**
     * Be told each time its own Model, State, Props, data or set of Children
     * changes, or it stops: never for a change below it alone.
     *
     * Returns how to stop.
     */
    subscribe(listener: () => void): () => void;
    /** It and everything under it, as plain data: the same object until it changes. */
    snapshot(): Instance<A>;
  };
}[Types<A>['state']['_tag']];

type EachSlot<A> = {
  [T in Types<A>['state']['_tag']]: {
    [K in keyof KidsIn<A, T>]: KidsIn<A, T>[K] extends {
      readonly each: Function;
    }
      ? K
      : never;
  }[keyof KidsIn<A, T>];
}[Types<A>['state']['_tag']] &
  string;

type EachActor<A, K> = {
  [T in Types<A>['state']['_tag']]: K extends keyof KidsIn<A, T>
    ? ActorOf<KidsIn<A, T>[K]>
    : never;
}[Types<A>['state']['_tag']];

export interface Untyped {
  readonly _tag: string;
  readonly path: Path;
  readonly key?: string;
  readonly model: unknown;
  readonly state: Tagged;
  readonly props: unknown;
  readonly data: AnyHeld['data'];
  readonly children: Readonly<Record<string, Untyped | ReadonlyArray<Untyped>>>;
  child(slot: string, key: string): Untyped | undefined;
  readonly workers: ReadonlyArray<WorkerStatus>;
  readonly operations: Readonly<Record<string, (args?: unknown) => Answering>>;
  readonly stopped: boolean;
  send(message: Tagged, from?: From): Sent;
  try(message: Tagged): Tried;
  until(test: (instance: Untyped) => boolean): Effect.Effect<Untyped, Stopped>;
  subscribe(listener: () => void): () => void;
  snapshot(): Instance;
}
