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

/*
 * Reaching the app from outside its tree: the root Instance, typed by its
 * Actor, and every Instance below it, by walking down from the root or
 * straight at its Address, which reach the same Instance. Each one holds
 * only its Address and its Actor, and reads the rest from the Runtime's
 * Snapshot whenever it is read, so it is always live. One that has stopped
 * reads what it held when last read, its data worked out from that. While
 * the Runtime runs, it can Send,
 * from outside unless said otherwise, and ask the Operations its Actor answers
 * in its current State; it can wait `until` its data passes a test, and
 * `try` a Message, which says what it would do from the Snapshot alone,
 * and change nothing else.
 */

/**
 * One live Instance: the Snapshot's Instance, and what only a Runtime
 * gives. Narrowed by its current State: `_tag` repeats the State's tag at
 * the top so a check on it narrows `state` and `children` together. Of no
 * Actor in particular, it is any Actor's.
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
    /** What its Workers are doing now. Empty once it has stopped. */
    readonly workers: ReadonlyArray<WorkerStatus>;
    /**
     * The Operations it may start now: the ones written at its top, and the
     * ones of the State `_tag` narrows it to. Each answers with an Effect,
     * or a Stream for one declared with `stream`, and fails with `Stopped`
     * once it has stopped, if it is not in that State when it starts, or
     * while the Runtime is stopped.
     */
    readonly operations: {
      readonly [K in keyof OperationsIn<A, T>]: OperationAs<
        OperationsIn<A, T>[K],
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
     * What a Message would do if it were Sent now, worked out from the
     * Snapshot alone: nothing is Sent and nothing runs. `InstanceNotFound`
     * once it is gone from the tree or the Runtime was let go; `Refused`,
     * with the reason, when the Message does not match its Schema or its
     * Update gives what its Schemas refuse; `Unhandled` with no rule for it
     * in this State; `NoChange`; or the `Changes` it makes.
     */
    try(message: Types<A>['message']): Tried<Types<A>['model']>;
    /**
     * Wait until its data passes `test`, read now and after every Message:
     * the Instance, narrowed as the test narrows it, or `Stopped` once it
     * has stopped first. Send, then wait `until` what the Message started is
     * done.
     */
    until<N extends LiveInstance<A>>(
      test: (instance: LiveInstance<A>) => instance is N,
    ): Effect.Effect<N, Stopped>;
    until(
      test: (instance: LiveInstance<A>) => boolean,
    ): Effect.Effect<LiveInstance<A>, Stopped>;
  };
}[Types<A>['state']['_tag']];

/** A live Instance as it is built, before its Actor types it. */
interface Untyped {
  readonly _tag: string;
  readonly address: Address;
  readonly key?: string;
  readonly model: unknown;
  readonly state: Tagged;
  readonly props: unknown;
  readonly data: AnyHeld['data'];
  readonly children: Readonly<Record<string, Untyped | ReadonlyArray<Untyped>>>;
  readonly workers: ReadonlyArray<WorkerStatus>;
  readonly operations: Readonly<Record<string, (args?: unknown) => Answering>>;
  readonly stopped: boolean;
  send(message: Tagged, from?: From): Sent;
  try(message: Tagged): Tried;
  until(test: (instance: Untyped) => boolean): Effect.Effect<Untyped, Stopped>;
}

/** What reaching needs of a Runtime. */
export interface Reachable {
  /** The root Instance now. */
  readonly root: () => Instance;
  /** The app's Time now: what a Message Sent now would be stamped with. */
  readonly now: () => number;
  /** Whether the Runtime has been let go. */
  readonly gone: () => boolean;
  readonly send: (address: Address, message: Tagged, from: From) => Sent;
  /** Calls `listener` once the Mailbox is empty, and on every start and stop. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Calls `listener` right after each Message is handled, while the Mailbox drains. */
  readonly observe: (listener: () => void) => () => void;
  readonly workers: (address: Address) => ReadonlyArray<WorkerStatus>;
  readonly operation: (
    address: Address,
    name: string,
    args: unknown,
    stream: boolean,
  ) => Answering;
}

/** The Instance at an Address, live; none if it is not in the tree now. */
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
    get workers() {
      return stopped() ? [] : app.workers(address);
    },
    get operations() {
      const tag = now().state._tag;
      return Object.fromEntries(
        Object.entries(definition.operations)
          .filter(
            ([, operation]) =>
              operation.state === undefined || operation.state === tag,
          )
          .map(([name, { stream }]) => [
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
        /**
         * Settles once the test passes or the Instance has stopped. A test
         * that throws ends the wait with a defect, never reaching the
         * Runtime that called it.
         */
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
        // After every Message, so a State one Message enters and the next
        // leaves is seen; and when the Runtime is let go, which no Message makes.
        leave.push(app.observe(check), app.subscribe(check));
        return Effect.sync(() => leave.forEach((unsubscribe) => unsubscribe()));
      }),
  };
  return self;
};
