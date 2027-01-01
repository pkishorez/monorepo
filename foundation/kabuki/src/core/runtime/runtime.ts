import {
  Clock,
  Context,
  Deferred,
  Effect,
  Exit,
  Layer,
  Queue,
  Scope,
} from 'effect';
import type { AnyActor, Tagged, Types } from '../actor/index.ts';
import { within } from '../snapshot/index.ts';
import type { Instance, Path, Snapshot } from '../snapshot/index.ts';
import type { Entry, From } from '../snapshot/index.ts';
import { fits, initial } from '../snapshot/index.ts';
import {
  attempt,
  build,
  Committed,
  childrenOf,
  drop,
  following,
  forkIn,
  halt as haltTree,
  handProps,
  keep,
  listOf,
  receive,
  start as startTree,
} from './instance/index.ts';
import type {
  Host,
  InstanceWork,
  Live,
  LiveInstance,
  Played,
  ProvideStatus,
  Services,
  Tree,
  Work,
  WorkFailure,
} from './instance/index.ts';
import { makeMailbox } from './mailbox.ts';
import type { Sent } from './mailbox.ts';
import { makeTime } from './time.ts';

export { Stopped } from './instance/index.ts';
export type {
  CommandStatus,
  InstanceWork,
  LiveInstance,
  Played,
  ProvideStatus,
  ReadStatus,
  Work,
  WorkerStatus,
  WorkFailure,
} from './instance/index.ts';
export type { Sent } from './mailbox.ts';

/** Capabilities an Actor's tree still needs from the app's Layer. */
export type Needs<A> = Types<A>['open'];

export type MessageOf<A> = [Types<A>] extends [never]
  ? Tagged & { readonly [field: string]: unknown }
  : Types<A>['message'];

type InputOf<A> = Types<A>['input'];

type PropsOf<A> = Types<A>['props'];

type Owed<T> = 0 extends 1 & T
  ? false
  : [T] extends [void]
    ? false
    : undefined extends T
      ? false
      : true;

type NeedsInput<A> = Owed<InputOf<A>>;

type NeedsProps<A> = Owed<PropsOf<A>>;

type Given<A> = {
  /** The root's Input, for init: read only when no Snapshot is given. */
  readonly input?: InputOf<A>;
  /**
   * The root's Props, as a parent hands a Child its own: read only when no
   * Snapshot is given.
   */
  readonly props?: PropsOf<A>;
};

type Owing<A> = (NeedsInput<A> extends true
  ? { readonly input: InputOf<A> }
  : {}) &
  (NeedsProps<A> extends true ? { readonly props: PropsOf<A> } : {});

type Starting<A> = true extends NeedsInput<A> | NeedsProps<A>
  ? | ({
        /** The Snapshot to run: the app carries on from it. */
        readonly snapshot: Snapshot<A>;
      } & Given<A>)
    | ({
        /** The Snapshot to run: the app carries on from it. */
        readonly snapshot?: undefined;
      } & Given<A> &
        Owing<A>)
  : {
      /** The Snapshot to run: the app carries on from it. */
      readonly snapshot?: Snapshot<A>;
    } & Given<A>;

/** How a Runtime runs: `live`, its work running, or as a `snapshot`, with no work and nothing Sent. */
export type Mode = 'live' | 'snapshot';

/**
 * How a Runtime of `A` is made: live with the app's Layer, which must cover
 * every Capability the tree still needs; or in `mode: 'snapshot'`, with none.
 */
export type RuntimeOptions<A> = Starting<A> &
  (
    | ({
        /** `live`, as by default: its work runs and Messages are Sent to it. */
        readonly mode?: 'live';
        /** Whether it runs from the moment it is made, as by default. */
        readonly running?: boolean;
        /**
         * Told each thing the root Emits, as a parent would hear it: a root
         * has no parent, so without this its Emits go nowhere.
         */
        readonly emitted?: (emit: Types<A>['emits']) => void;
        /** What its Time is read from and its work sleeps on: the real one, unless given. */
        readonly clock?: Clock.Clock;
      } & ([Needs<A>] extends [never]
        ? { readonly layer?: Layer.Layer<never> }
        : { readonly layer: Layer.Layer<Needs<A>> }))
    | {
        /** The same Instances with no Layer: no work runs and nothing can be Sent, only `apply`. */
        readonly mode: 'snapshot';
        /** With `true`, a Message Sent to it is played, its Update and its Emits, still with no work. */
        readonly answers?: boolean;
        readonly running?: false;
        readonly layer?: Layer.Layer<any>;
      }
  );

export type OptionsFor<A> = [Needs<A>] extends [never]
  ? true extends NeedsInput<A> | NeedsProps<A>
    ? [options: RuntimeOptions<A>]
    : [options?: RuntimeOptions<A>]
  : [options: RuntimeOptions<A>];

export interface Runtime<A = AnyActor> {
  readonly actor: A;
  /** `live`, or `snapshot`: no work, nothing Sent, entries played by `apply`. */
  readonly mode: Mode;
  /** The root Instance, live and typed: walk down from it to any Instance, and Send to it. */
  readonly root: LiveInstance<A>;
  /**
   * The Instance at a Path, the same one walking down from the root reaches,
   * typed by the Path's Actor; none if none is there now.
   */
  at<B>(path: Path<B>): LiveInstance<B> | undefined;
  /**
   * The app as data, now: read from the Instances when asked, sharing every
   * Instance that did not change since it was last read.
   */
  readonly snapshot: Snapshot<A>;
  /**
   * Whether it runs: its Workers, Provides and Commands, and the Messages Sent to it.
   *
   * Always false in `mode: 'snapshot'`.
   */
  readonly running: boolean;
  /**
   * Run again from what its Instances hold: the Workers and reads their data
   * asks for start, at once unless work is still stopping.
   *
   * No past Command runs again. Nothing in `mode: 'snapshot'`.
   */
  start(): Promise<void>;
  /**
   * Stop all work, and Time with it.
   *
   * A Send is refused until it starts again.
   */
  stop(): Promise<void>;
  /**
   * Stop, and let go of everything it holds: every Instance stops.
   *
   * Nothing Sent after arrives.
   */
  dispose(): Promise<void>;
  /**
   * Become a Snapshot handed in, and carry Time on from its Time.
   *
   * All work stops, the Instances become the Snapshot's, an Instance at the
   * same Path kept as the same object, and the work starts again if it was
   * running. No Command runs.
   */
  restore(snapshot: Snapshot<A>): Promise<void>;
  /**
   * How many times it became a Snapshot handed in, by `restore`: what a
   * tool keeping its entries reads to learn they no longer lead to it.
   */
  readonly restores: number;
  /**
   * Play one entry, a Message or a value a read set, in `mode: 'snapshot'` alone.
   *
   * The Update is checked and written, the Children brought in line and the
   * subscribers told. No Command runs and no Emit is Sent: an Emit is in the
   * log as its own entry.
   *
   * Throws, changing nothing, when the Message or what the Update gives does
   * not match its Schemas.
   */
  apply(entry: Entry): Played;
  /**
   * Hand the root new Props, as a parent hands a Child new ones after its Update.
   *
   * The root writes them, brings its Children in line and starts or stops
   * the Workers that read them; none of its rules runs, and Props the same
   * by value change nothing. Live or in `mode: 'snapshot'`, and never in the
   * log.
   *
   * Throws, changing nothing, when they do not match their Schema.
   */
  setProps(props: PropsOf<A>): void;
  /**
   * Called once the Mailbox is empty, with the entries played since the last
   * call, oldest first; and on every start, stop and restore, and when it is
   * let go, with none.
   *
   * Returns how to stop.
   */
  subscribe(listener: (entries: ReadonlyArray<Entry>) => void): () => void;
  /**
   * A Queue of the Snapshot now, then whenever `subscribe` is called, until its
   * Scope closes; a slow reader gets only the latest.
   *
   * As a Stream: `Stream.unwrap(Effect.map(runtime.changes, Stream.fromQueue))`.
   */
  readonly changes: Effect.Effect<
    Queue.Dequeue<Snapshot<A>>,
    never,
    Scope.Scope
  >;
  /**
   * The Time now, in milliseconds.
   *
   * Stands still while stopped; in `mode: 'snapshot'`, the Time of the last
   * entry played.
   */
  now(): number;
  /**
   * What the running app is doing now: each live Instance's Workers, Commands
   * still running and Provides, the app's Layer, the latest failures, kept
   * after their Instance stops, and whether it is settled.
   *
   * Never in a Snapshot.
   */
  work(): Work;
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

type Made = {
  readonly snapshot?: Snapshot<any>;
  readonly input?: unknown;
  readonly props?: unknown;
  readonly running?: boolean;
  readonly mode?: Mode;
  readonly answers?: boolean;
  readonly layer?: Layer.Layer<any>;
  readonly emitted?: (emit: Tagged) => void;
  readonly clock?: Clock.Clock;
};

const open = <A extends AnyActor>(
  actor: A,
  options: Made,
  environment: Context.Context<never>,
): Runtime<A> => {
  const definition = actor.definition;
  const mode = options.mode ?? 'live';
  const live = mode === 'live';
  const answers = !live && options.answers === true;
  const layer = options.layer;
  const first = checked(
    actor,
    options.snapshot ?? initial(definition, options.input, options.props),
  );

  const clock = Context.get(environment, Clock.Clock);
  const time = makeTime(() => clock.monotonicTimeNanosUnsafe(), first.at);
  const scope = Scope.makeUnsafe();
  let at = first.at;
  let read: Snapshot | undefined = first;
  let running = false;
  let wanted = live && options.running !== false;
  let stopping: Promise<void> = Promise.resolve();
  let halting = 0;
  let disposing: Promise<void> | undefined;
  let services: Services | undefined;
  let layered: ProvideStatus | undefined;
  const failures: Array<WorkFailure> = [];

  let played: Array<Entry> = [];
  const listeners = new Set<(entries: ReadonlyArray<Entry>) => void>();
  const notify = () => {
    const entries = played.length === 0 ? NONE : played;
    played = [];
    for (const listener of listeners) listener(entries);
  };
  const subscribe = (listener: (entries: ReadonlyArray<Entry>) => void) => {
    const once = (entries: ReadonlyArray<Entry>) => listener(entries);
    listeners.add(once);
    return () => void listeners.delete(once);
  };

  const deliver = (entry: Entry, to: Live) => {
    if (!running && !answers) return 'dropped' as const;
    let result: Played;
    let failed: { readonly error: unknown } | undefined;
    try {
      result = 'data' in entry ? keep(to, entry) : receive(to, entry);
    } catch (error) {
      if (!(error instanceof Committed)) throw error;
      result = error.played;
      failed = { error: error.cause };
    }
    if (failed) {
      at = entry.at;
      played.push(entry);
      throw failed.error;
    }
    if (result.outcome === 'dropped') return result.outcome;
    if ('data' in entry && result.outcome !== 'handled') return result.outcome;
    at = entry.at;
    played.push(entry);
    if (result.commands.length > 0) to.effects?.command(result.commands);
    if (!to.parent && options.emitted)
      for (const emit of result.emits) options.emitted(emit);
    for (const { message, from } of result.emitted)
      post(to.parent!, message, from, entry.at);
    return result.outcome;
  };
  const mailbox = makeMailbox<Live>(time.now, deliver, notify);
  const post = (
    to: Live,
    message: Tagged,
    from: From,
    emittedAt?: number,
  ): Sent => {
    to.check(message);
    return mailbox.send(to, message, from, emittedAt);
  };

  const failed = (failure: WorkFailure) => {
    failures.push(failure);
    if (failures.length > KEPT_FAILURES) failures.shift();
  };

  const host: Host = {
    send: (to, message, from) => post(to as Live, message, from),
    set: (to, data, from, alive) => mailbox.set(to as Live, data, from, alive),
    now: time.now,
    services: environment,
    failed,
  };

  const tree: Tree = {
    root: definition,
    takes: () => running || answers,
    gone: () => disposing !== undefined,
    now: () => (live ? time.now() : at),
    post: (to, message, from) => mailbox.send(to, message, from),
    attempt,
    drained: (listener) => subscribe(() => listener()),
    host: live ? host : undefined,
    place: () => ({ scope, services: built() }),
  };

  const root = build(tree, definition, first.root);

  const built = () => {
    if (services) return services;
    const made = Deferred.makeUnsafe<Context.Context<never>>();
    layered = { status: 'building' };
    forkIn(
      host,
      scope,
      `${definition.name} Layer`,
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
          path: definition.name as Path,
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
      built();
      startTree(root);
      running = true;
    });
    notify();
  };

  const halt = (): Promise<void> => {
    if (!running) return stopping;
    running = false;
    const effects = root.working;
    drop(root);
    time.stop();
    notify();
    halting++;
    return (stopping = stopping
      .then(() =>
        effects
          ? Effect.runPromiseWith(environment)(effects.close())
          : undefined,
      )
      .finally(() => void halting--));
  };

  const stop = (): Promise<void> => {
    wanted = false;
    return halt();
  };

  const start = (): Promise<void> => {
    if (disposing || !live) return Promise.resolve();
    wanted = true;
    if (halting === 0) {
      try {
        if (!running) run();
      } catch (error) {
        return Promise.reject(error);
      }
      return Promise.resolve();
    }
    return stopping.then(() => {
      if (wanted && !disposing && !running) run();
    });
  };

  const become = (given: Snapshot) => {
    const reconcile = (node: Live, instance: Instance) => {
      const before = node.snapshot();
      const reused = new Set<Live>();
      const children = childrenOf(tree, node, instance, (child) => {
        const kept = node.childAt(child.path);
        if (!kept) return undefined;
        reused.add(kept);
        reconcile(kept, child);
        return kept;
      });
      for (const held of Object.values(node.children))
        for (const kid of listOf(held)) if (!reused.has(kid)) haltTree(kid);
      node.become(instance, children);
      if (before !== instance) node.notify();
    };
    reconcile(root, given.root);
    at = given.at;
    read = given;
  };

  let restores = 0;
  const restore = (next: Snapshot<A>): Promise<void> => {
    if (disposing) return Promise.resolve();
    let given: Snapshot;
    try {
      given = checked(actor, next);
      const reason = fits(definition, given.root);
      if (reason !== undefined)
        throw new TypeError(
          `[@kestack/kabuki] a Runtime of ${actor.name} cannot restore this Snapshot: ${reason}`,
        );
    } catch (error) {
      return Promise.reject(error);
    }
    const halted = halt();
    try {
      become(given);
    } catch (error) {
      return Promise.reject(error);
    }
    restores++;
    time.set(given.at);
    notify();
    return wanted ? start() : halted;
  };

  const dispose = (): Promise<void> => {
    if (disposing) return disposing;
    wanted = false;
    mailbox.close();
    disposing = halt().then(() =>
      Effect.runPromiseWith(environment)(Scope.close(scope, Exit.void)),
    );
    haltTree(root);
    notify();
    return disposing;
  };

  const find = (path: string): Live | undefined => {
    if (!within(root.path, path)) return undefined;
    let node: Live | undefined = root;
    while (node && node.path.length < path.length) {
      const slash = path.indexOf('/', node.path.length + 1);
      node = node.childAt(slash < 0 ? path : path.slice(0, slash));
    }
    return node;
  };

  const apply = (entry: Entry): Played => {
    if (live)
      throw new TypeError(
        `[@kestack/kabuki] apply plays an entry on a Runtime in mode 'snapshot' only: Send to a live one`,
      );
    const to = find(entry.to);
    if (to && 'message' in entry) to.check(entry.message);
    const result: Played = !to
      ? { outcome: 'dropped', commands: [], emits: [], emitted: [] }
      : 'data' in entry
        ? keep(to, entry)
        : receive(to, entry);
    at = entry.at;
    if (result.outcome !== 'dropped') played.push(entry);
    notify();
    return result;
  };

  const setProps = (props: unknown): void => {
    if (disposing) return;
    mailbox.hold(() => handProps(root, props));
  };

  const work = (): Work => {
    const instances: Record<string, InstanceWork> = {};
    const gather = (node: Live) => {
      const { effects } = node;
      if (!effects) return;
      instances[node.path] = effects.work();
      for (const held of Object.values(node.children))
        for (const kid of listOf(held)) gather(kid);
    };
    if (running) gather(root);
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

  const runtime: Runtime<A> = {
    actor,
    mode,
    root: root as unknown as LiveInstance<A>,
    at: ((path: string) => find(path)) as Runtime<A>['at'],
    get snapshot() {
      const now = root.snapshot();
      if (read?.root !== now || read.at !== at) read = { root: now, at };
      return read as Snapshot<A>;
    },
    get running() {
      return running;
    },
    start,
    stop,
    dispose,
    restore,
    get restores() {
      return restores;
    },
    apply,
    setProps,
    subscribe,
    changes: following(
      Queue.sliding<Snapshot<A>>(1),
      () => runtime.snapshot,
      subscribe,
    ),
    now: tree.now,
    work,
  };

  if (wanted) run();
  return runtime;
};

const checked = (actor: AnyActor, snapshot: Snapshot<any>): Snapshot => {
  if (snapshot?.root?.path !== actor.name)
    throw new TypeError(
      `[@kestack/kabuki] a Runtime of ${actor.name} cannot run a Snapshot whose root is ${snapshot?.root?.path}`,
    );
  return snapshot as Snapshot;
};

/**
 * Make a Runtime from a Snapshot, or from the root's Input: live and running
 * with the app's Layer, or in `mode: 'snapshot'`.
 */
const make = <A extends AnyActor>(
  actor: A,
  ...[options]: OptionsFor<A>
): Runtime<A> => {
  const made = (options ?? {}) as Made;
  return open(actor, made, environmentOf(made.clock ?? realClock()));
};

/** Make a Runtime for Effect code: on the clock it runs with, and let go when its Scope closes. */
const scoped = <A extends AnyActor>(
  actor: A,
  ...[options]: OptionsFor<A>
): Effect.Effect<Runtime<A>, never, Scope.Scope> =>
  Effect.gen(function* () {
    const clock = yield* Clock.Clock;
    const runtime = open(actor, (options ?? {}) as Made, environmentOf(clock));
    yield* Effect.addFinalizer(() => Effect.promise(() => runtime.dispose()));
    return runtime;
  });

/** What an app runs as: its live Instances, or a Snapshot's, read as data when asked. */
export const Runtime = { make, scoped };
