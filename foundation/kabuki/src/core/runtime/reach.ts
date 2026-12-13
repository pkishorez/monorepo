import { Effect } from 'effect';
import type {
  ActorDefinition,
  ActorOf,
  AnyActor,
  AnyHeld,
  ChildAs,
  KidsIn,
  Only,
  OperationsIn,
  OperationAs,
  Tagged,
  Types,
} from '../actor/index.ts';
import { Stopped, later, stopped as refused } from './live/index.ts';
import type { Answering, WorkerStatus } from './live/index.ts';
import type { Sent } from './mailbox.ts';
import {
  heldOf,
  instanceAt,
  isMany,
  pathTo,
  tryMessage,
} from '../snapshot/index.ts';
import type { Address, From, Instance, Tried } from '../snapshot/index.ts';

/**
 * One live Instance: the Snapshot's Instance, and what only a Runtime gives.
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
    readonly address: Address<A>;
    /** Its key, if it is a keyed Child. */
    readonly key?: string;
    readonly model: Types<A>['model'];
    readonly state: Only<Types<A>['state'], T>;
    /** What its parent hands it now. */
    readonly props: Types<A>['props'];
    /** Each data entry, as its status and value now. */
    readonly data: Types<A>['data'];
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
    /** Whether it is gone from the Snapshot, or the Runtime was let go: nothing Sent to it arrives. */
    readonly stopped: boolean;
    /**
     * Send it a Message, from outside the tree unless `from` says otherwise,
     * and say what became of it: `handled` by a rule, `ignored` with no
     * rule for it in this State, `queued` behind a Message being played, or
     * `refused` once it has stopped, while the Runtime is stopped, or when
     * the Message does not match its Schema.
     */
    send(message: Types<A>['message'], from?: From): Sent;
    /**
     * What a Message would do if it were Sent now, worked out from the Snapshot
     * alone: nothing is Sent and nothing runs.
     */
    try(message: Types<A>['message']): Tried<Types<A>['model']>;
    /**
     * Wait until its data passes `test`, read now and after every Message: the
     * Instance, narrowed as the test narrows it, or `Stopped` once it has
     * stopped first.
     */
    until<N extends LiveInstance<A>>(
      test: (instance: LiveInstance<A>) => instance is N,
    ): Effect.Effect<N, Stopped>;
    until(
      test: (instance: LiveInstance<A>) => boolean,
    ): Effect.Effect<LiveInstance<A>, Stopped>;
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

interface Untyped {
  readonly _tag: string;
  readonly address: Address;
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
}

export interface Reachable {
  readonly root: () => Instance;
  readonly now: () => number;
  readonly gone: () => boolean;
  readonly send: (address: Address, message: Tagged, from: From) => Sent;
  readonly subscribe: (listener: () => void) => () => void;
  readonly observe: (listener: () => void) => () => void;
  readonly workers: (address: Address) => ReadonlyArray<WorkerStatus>;
  readonly operation: (
    address: Address,
    name: string,
    args: unknown,
    stream: boolean,
  ) => Answering;
}

export const reach = (
  app: Reachable,
  root: ActorDefinition,
  address: Address,
): Untyped | undefined => {
  const found = pathTo(root, app.root(), address)?.at(-1);
  return found && live(app, root, found.definition, found.instance);
};

const OUTSIDE: From = { kind: 'outside' };

const live = (
  app: Reachable,
  root: ActorDefinition,
  definition: ActorDefinition,
  first: Instance,
): Untyped => {
  const { address, key } = first;
  let last = first;
  const found = () => instanceAt(app.root(), address);
  const now = () => (last = found() ?? last);
  const stopped = () => app.gone() || found() === undefined;

  const self: Untyped = {
    address,
    ...(key === undefined ? {} : { key }),
    get _tag() {
      return now().state._tag;
    },
    get model() {
      return now().model;
    },
    get state() {
      return now().state;
    },
    get props() {
      return now().props;
    },
    get data() {
      return heldOf(definition, now()).data;
    },
    get children() {
      const { state, children } = now();
      const slots = definition.children[state._tag] ?? {};
      return Object.fromEntries(
        Object.entries(children).map(([slot, held]) => {
          const child = (instance: Instance) =>
            live(app, root, slots[slot]!.definition, instance);
          return [slot, isMany(held) ? held.map(child) : child(held)];
        }),
      );
    },
    child: (slot: string, key: string) => {
      const { state, children } = now();
      const held = Object.hasOwn(children, slot) ? children[slot] : undefined;
      const found =
        held && isMany(held)
          ? held.find((each) => each.key === key)
          : undefined;
      return (
        found &&
        live(
          app,
          root,
          definition.children[state._tag]![slot]!.definition,
          found,
        )
      );
    },
    get workers() {
      return stopped() ? [] : app.workers(address);
    },
    get operations() {
      return Object.fromEntries(
        Object.entries(definition.operations).map(([name, { stream }]) => [
          name,
          (args?: unknown) =>
            later(stream, () =>
              stopped()
                ? refused(stream, address, name)
                : app.operation(address, name, args, stream),
            ),
        ]),
      );
    },
    get stopped() {
      return stopped();
    },
    send: (message: Tagged, from: From = OUTSIDE) => {
      if (stopped()) return 'refused';
      try {
        definition.check.message(
          message,
          `Message ${JSON.stringify(message._tag)}`,
        );
      } catch {
        return 'refused';
      }
      return app.send(address, message, from);
    },
    try: (message: Tagged) => {
      if (app.gone()) return { _tag: 'InstanceNotFound' };
      const at = app.now();
      return tryMessage(root, { root: app.root(), at }, address, message, at);
    },
    until: (test) =>
      Effect.callback<Untyped, Stopped>((resume) => {
        let done = false;
        const leave: Array<() => void> = [];
        const finish = (exit: Effect.Effect<Untyped, Stopped>) => {
          done = true;
          leave.forEach((unsubscribe) => unsubscribe());
          resume(exit);
        };
        const check = () => {
          if (done) return;
          if (stopped())
            return finish(Effect.fail(new Stopped({ instance: address })));
          let passed: boolean;
          try {
            passed = test(self);
          } catch (error) {
            return finish(Effect.die(error));
          }
          if (passed) finish(Effect.succeed(self));
        };
        check();
        if (done) return;
        leave.push(app.observe(check), app.subscribe(check));
        return Effect.sync(() => leave.forEach((unsubscribe) => unsubscribe()));
      }),
  };
  return self;
};
