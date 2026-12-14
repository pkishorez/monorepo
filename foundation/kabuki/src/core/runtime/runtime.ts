import {
  Clock,
  Context,
  Deferred,
  Effect,
  Exit,
  Layer,
  Queue,
  Scope,
  Stream,
} from 'effect';
import type { AnyActor, Tagged, Types } from '../actor/index.ts';
import { actorAt, Snapshot } from '../snapshot/index.ts';
import type { Address, Entry, From } from '../snapshot/index.ts';
import { LiveTree, forkIn, later, stopped } from './live/index.ts';
import type {
  Host,
  ProvideStatus,
  Services,
  Work,
  WorkFailure,
} from './live/index.ts';
import { makeMailbox } from './mailbox.ts';
import type { Sent } from './mailbox.ts';
import { reach } from './reach.ts';
import type { LiveInstance } from './reach.ts';
import { makeTime } from './time.ts';

export type { LiveInstance } from './reach.ts';
export { Stopped } from './live/index.ts';
export type {
  CommandStatus,
  InstanceWork,
  ProvideStatus,
  ReadStatus,
  Work,
  WorkerStatus,
  WorkFailure,
} from './live/index.ts';
export type { Sent } from './mailbox.ts';

/** Capabilities an Actor's tree still needs from the app's Layer. */
export type Needs<A> = Types<A>['open'];

export type MessageOf<A> = [Types<A>] extends [never]
  ? Tagged & { readonly [field: string]: unknown }
  : Types<A>['message'];

type InputOf<A> = Types<A>['input'];

type NeedsInput<A> = 0 extends 1 & InputOf<A>
  ? false
  : [InputOf<A>] extends [void]
    ? false
    : undefined extends InputOf<A>
      ? false
      : true;

interface RuntimeSettings<A = AnyActor> {
  readonly snapshot?: Snapshot<A>;
  readonly input?: InputOf<A>;
  readonly running?: boolean;
}

type Starting<A> =
  NeedsInput<A> extends true
    ? | {
          /** The Snapshot to run: the app carries on from it. */
          readonly snapshot: Snapshot<A>;
          /** The root's Input, for init: read only when no Snapshot is given. */
          readonly input?: InputOf<A>;
        }
      | {
          /** The Snapshot to run: the app carries on from it. */
          readonly snapshot?: undefined;
          /** The root's Input, for init: read only when no Snapshot is given. */
          readonly input: InputOf<A>;
        }
    : {
        /** The Snapshot to run: the app carries on from it. */
        readonly snapshot?: Snapshot<A>;
        /** The root's Input, for init: read only when no Snapshot is given. */
        readonly input?: InputOf<A>;
      };

/** How a Runtime of `A` is made: with the app's Layer, which must cover every Capability the tree still needs. */
export type RuntimeOptions<A> = {
  /** Whether it runs from the moment it is made, as by default. */
  readonly running?: boolean;
} & Starting<A> &
  ([Needs<A>] extends [never]
    ? { readonly layer?: Layer.Layer<never> }
    : { readonly layer: Layer.Layer<Needs<A>> });

export type OptionsFor<A> = [Needs<A>] extends [never]
  ? NeedsInput<A> extends true
    ? [options: RuntimeOptions<A>]
    : [options?: RuntimeOptions<A>]
  : [options: RuntimeOptions<A>];

export interface Runtime<A = AnyActor> {
  readonly actor: A;
  /** The app as data, now. */
  readonly snapshot: Snapshot<A>;
  /** Whether it runs: its Workers, Provides and Commands, and the Messages Sent to it. */
  readonly running: boolean;
  /** The root Instance, live and typed: walk down from it to any Instance, and Send to it. */
  readonly root: LiveInstance<A>;
  /**
   * The Instance at an Address, the same one walking down from the root
   * reaches, typed by the Address's Actor; none if it is not in the tree
   * now.
   */
  at<B>(address: Address<B>): LiveInstance<B> | undefined;
  /**
   * Become a Snapshot handed in, and carry Time on from its Time.
   *
   * The tree changes only what differs: a Worker both Snapshots ask for, at the
   * same Address, is not touched. With `restart`, all work stops and starts
   * again from it. Either way no Command runs. Stopped, only the Snapshot
   * changes. Done once the new Snapshot is in place and, restarting, the work
   * runs again.
   */
  follow(
    snapshot: Snapshot<A>,
    options?: { readonly restart?: boolean },
  ): Promise<void>;
  /**
   * Run again from its Snapshot: the Workers and Provides its data asks for
   * start, at once unless work is still stopping.
   *
   * No past Command runs again.
   */
  start(): Promise<void>;
  /**
   * Stop all work, and Time with it.
   *
   * A Send is refused until it starts again.
   */
  stop(): Promise<void>;
  /**
   * Called once the Mailbox is empty, with the entries played since the last
   * call, oldest first; and on every start, stop and Snapshot followed, and
   * when it is let go, with none.
   *
   * Returns how to stop.
   */
  subscribe(listener: (entries: ReadonlyArray<Entry>) => void): () => void;
  /** The Snapshot now, then whenever `subscribe` is called; a slow reader gets only the latest. */
  readonly changes: Stream.Stream<Snapshot<A>>;
  /**
   * The Time now, in milliseconds.
   *
   * Stands still while stopped.
   */
  now(): number;
  /**
   * What the running app is doing now: each live Instance's Workers, Commands
   * still running and Provides, the app's Layer, the latest failures, kept
   * after their Instance stops, and whether it is settled.
   *
   * Never in a Snapshot or a History.
   */
  work(): Work;
  /**
   * Stop, and let go of everything it holds.
   *
   * Nothing Sent after arrives.
   */
  dispose(): Promise<void>;
}

const environmentOf = (clock: Clock.Clock): Context.Context<never> =>
  Context.make(Clock.Clock, clock) as Context.Context<never>;

const realClock = () =>
  Effect.runSync(
    Effect.gen(function* () {
      return yield* Clock.Clock;
    }),
  );

const NONE: ReadonlyArray<Entry> = [];

const KEPT_FAILURES = 20;

type Made<A> = RuntimeSettings<A> & { readonly layer?: Layer.Layer<any> };

const open = <A extends AnyActor>(
  actor: A,
  options: Made<A>,
  environment: Context.Context<never>,
): Runtime<A> => {
  const root = actor.definition;
  const layer = options.layer;
  let snapshot: Snapshot = checked(
    actor,
    options.snapshot ?? Snapshot.init(actor, options.input),
  );

  const clock = Context.get(environment, Clock.Clock);
  const time = makeTime(() => clock.monotonicTimeNanosUnsafe(), snapshot.at);
  const scope = Scope.makeUnsafe();
  let tree: LiveTree | undefined;
  let wanted = options.running !== false;
  let stopping: Promise<void> = Promise.resolve();
  let halting = 0;
  let disposing: Promise<void> | undefined;
  let services: Services | undefined;
  let layered: ProvideStatus | undefined;
  const failures: Array<WorkFailure> = [];

  let played: Array<Entry> = [];
  const listeners = new Set<(entries: ReadonlyArray<Entry>) => void>();
  const observers = new Set<() => void>();
  const notify = () => {
    const entries = played.length === 0 ? NONE : played;
    played = [];
    listeners.forEach((listener) => listener(entries));
  };
  const subscribe = (listener: (entries: ReadonlyArray<Entry>) => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const observe = (observer: () => void) => {
    observers.add(observer);
    return () => void observers.delete(observer);
  };

  const deliver = (entry: Entry) => {
    const running = tree;
    if (!running) return 'dropped' as const;
    const next = Snapshot.next(actor, snapshot as Snapshot<A>, entry);
    if ('data' in entry && next.outcome !== 'handled') return next.outcome;
    snapshot = next.snapshot;
    played.push(entry);
    running.follow(snapshot.root);
    if (tree === running) running.command(entry.to, next.commands);
    observers.forEach((observer) => observer());
    for (const { to, message, from } of next.emitted)
      post(to, message, from, entry.at);
    return next.outcome;
  };
  const mailbox = makeMailbox(time.now, deliver, notify);
  const post = (
    to: Address,
    message: Tagged,
    from: From,
    emittedAt?: number,
  ): Sent => {
    actorAt(root, snapshot.root, to)?.check.message(
      message,
      `Message ${JSON.stringify(message._tag)}`,
    );
    return mailbox.send(to, message, from, emittedAt);
  };

  const failed = (failure: WorkFailure) => {
    failures.push(failure);
    if (failures.length > KEPT_FAILURES) failures.shift();
  };

  const host: Host = {
    send: post,
    set: mailbox.set,
    now: time.now,
    services: environment,
    failed,
  };

  const built = () => {
    if (services) return services;
    const made = Deferred.makeUnsafe<Context.Context<never>>();
    layered = { status: 'building' };
    forkIn(
      host,
      scope,
      `${root.name} Layer`,
      Layer.buildWithScope(
        (layer ?? Layer.empty) as Layer.Layer<never>,
        scope,
      ).pipe(
        Effect.flatMap((context) =>
          Deferred.succeed(made, Context.merge(environment, context)),
        ),
        Effect.tap(() =>
          Effect.sync(() => void (layered = { status: 'built' })),
        ),
      ),
      (failure) => {
        layered = { status: 'failed', failure };
        failed({
          address: root.name as Address,
          kind: 'layer',
          name: '',
          failure,
          at: time.now(),
        });
      },
    );
    return (services = made);
  };

  const run = () => {
    time.start();
    mailbox.hold(() => {
      tree = LiveTree.start(root, snapshot.root, host, scope, built());
    });
    notify();
  };

  const halt = (): Promise<void> => {
    if (!tree) return stopping;
    const stopped = tree;
    tree = undefined;
    time.stop();
    notify();
    halting++;
    return (stopping = stopping
      .then(() => Effect.runPromiseWith(environment)(stopped.stop()))
      .finally(() => void halting--));
  };

  const stop = (): Promise<void> => {
    wanted = false;
    return halt();
  };

  const start = (): Promise<void> => {
    if (disposing) return Promise.resolve();
    wanted = true;
    if (halting === 0) {
      try {
        if (!tree) run();
      } catch (error) {
        return Promise.reject(error);
      }
      return Promise.resolve();
    }
    return stopping.then(() => {
      if (wanted && !disposing && !tree) run();
    });
  };

  const follow = (
    next: Snapshot<A>,
    options?: { readonly restart?: boolean },
  ): Promise<void> => {
    if (disposing) return Promise.resolve();
    let given: Snapshot;
    try {
      given = checked(actor, next);
    } catch (error) {
      return Promise.reject(error);
    }
    if (options?.restart) {
      const halted = halt();
      snapshot = given;
      time.set(given.at);
      notify();
      return wanted ? start() : halted;
    }
    return new Promise<void>((resolve, reject) => {
      const become = () => {
        try {
          snapshot = given;
          time.set(given.at);
          tree?.follow(given.root);
          observers.forEach((observer) => observer());
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      mailbox.run(become);
    });
  };

  const dispose = (): Promise<void> => {
    if (disposing) return disposing;
    wanted = false;
    mailbox.close();
    disposing = halt().then(() =>
      Effect.runPromiseWith(environment)(Scope.close(scope, Exit.void)),
    );
    notify();
    return disposing;
  };

  const work = (): Work => {
    const instances = tree?.work() ?? {};
    const settled =
      layered?.status !== 'building' &&
      Object.values(instances).every(
        ({ workers, reads, commands, provides }) =>
          commands.length === 0 &&
          workers.every(({ status }) => status !== 'waiting') &&
          reads.every(({ status }) => status !== 'waiting') &&
          provides.every(({ status }) => status !== 'building'),
      );
    return {
      instances,
      ...(layered ? { layer: layered } : {}),
      failures: [...failures],
      settled,
    };
  };

  const reachable = {
    root: () => snapshot.root,
    now: () => time.now(),
    gone: () => disposing !== undefined,
    send: (to: Address, message: Tagged, from: From): Sent =>
      tree ? post(to, message, from) : 'refused',
    subscribe: (listener: () => void) => subscribe(listener),
    observe,
    workers: (address: Address) => tree?.workers(address) ?? [],
    operation: (
      address: Address,
      name: string,
      args: unknown,
      stream: boolean,
    ) =>
      later(
        stream,
        () =>
          tree?.operation(address, name, args, stream) ??
          stopped(stream, address, name),
      ),
  };
  const top = reach(reachable, root, root.name as Address)!;

  const runtime: Runtime<A> = {
    actor,
    get snapshot() {
      return snapshot as Snapshot<A>;
    },
    get running() {
      return tree !== undefined;
    },
    root: top as unknown as LiveInstance<A>,
    at: ((address: Address) =>
      reach(reachable, root, address)) as Runtime<A>['at'],
    follow,
    start,
    stop,
    subscribe,
    changes: Stream.callback<Snapshot<A>>(
      (queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const offer = () =>
              void Queue.offerUnsafe(queue, snapshot as Snapshot<A>);
            offer();
            return subscribe(offer);
          }),
          (unsubscribe) => Effect.sync(unsubscribe),
        ),
      { bufferSize: 1, strategy: 'sliding' },
    ),
    now: time.now,
    work,
    dispose,
  };

  if (wanted) run();
  return runtime;
};

const checked = (actor: AnyActor, snapshot: Snapshot<any>): Snapshot => {
  if (snapshot?.root?.address !== actor.name)
    throw new TypeError(
      `[@kestack/kabuki] a Runtime of ${actor.name} cannot run a Snapshot whose root is ${snapshot?.root?.address}`,
    );
  return snapshot as Snapshot;
};

/** Make a Runtime from a Snapshot, or from the root's Input, running, with the app's Layer. */
const make = <A extends AnyActor>(
  actor: A,
  ...[options]: OptionsFor<A>
): Runtime<A> =>
  open(actor, (options ?? {}) as Made<A>, environmentOf(realClock()));

/** Make a Runtime for Effect code: on the clock it runs with, and let go when its Scope closes. */
const scoped = <A extends AnyActor>(
  actor: A,
  ...[options]: OptionsFor<A>
): Effect.Effect<Runtime<A>, never, Scope.Scope> =>
  Effect.gen(function* () {
    const clock = yield* Clock.Clock;
    const runtime = open(
      actor,
      (options ?? {}) as Made<A>,
      environmentOf(clock),
    );
    yield* Effect.addFinalizer(() => Effect.promise(() => runtime.dispose()));
    return runtime;
  });

/** What an app runs as: its Snapshot, kept alive. */
export const Runtime = { make, scoped };
