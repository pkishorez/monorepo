// oxlint-disable-next-line no-restricted-imports -- the app's one mount effect: counting mounts makes and lets go of the Runtime, which lives outside React.
import { Suspense, useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Cause, Effect, Exit, Layer, Scope } from 'effect';
import type { Context } from 'effect';
import { Runtime, Snapshot } from '../core/index.ts';
import type { AnyActor, Needs, SavedSnapshot } from '../core/index.ts';
import { Drawn } from './kabuki.tsx';
import { LazyContext } from './draw/index.ts';
import type { LazyView, ViewOf } from './draw/index.ts';
import { registry } from './registry.ts';

type Unmet<A, Provided> = [Exclude<Needs<A>, Provided>] extends [never]
  ? []
  : [unmet: { readonly missingCapabilities: Exclude<Needs<A>, Provided> }];

export type AppSetup<Provided = never> = AppOptions & {
  readonly layer?: Layer.Layer<Provided, never, never>;
};

type AnySetup = AppOptions & {
  readonly layer?: Layer.Layer<never, never, never>;
};

type ProvidedBy<S> = S extends {
  readonly layer: Layer.Layer<infer Provided, never, never>;
}
  ? Provided
  : never;

export interface AppOptions {
  /**
   * What the app is called: the Snapshot its last mount leaves is picked up by
   * the next mount of an app with this name, after a hot reload too.
   */
  readonly name?: string;
  /** A Snapshot saved before: the app is first drawn at it, and its Runtime carries on from there. */
  readonly saved?: SavedSnapshot;
  /**
   * The root's Input, read once, when the app is first made from init: not for
   * a saved Snapshot, nor one a hot reload left.
   */
  readonly input?: () => unknown;
  /**
   * What runs beside the app in a browser, such as a devtool: each is called
   * with the app once its Runtime is made at the first mount, and what it
   * returns when the last mount goes, as after a hot reload.
   */
  readonly attach?: ReadonlyArray<Attachment>;
}

/** Something outside the app that runs beside its Runtime: called with the app, it returns how to stop. */
export type Attachment<A = AnyActor> = (app: AppRuntime<A>) => () => void;

/**
 * The app, for code outside the tree: a timeline, a devtool.
 *
 * Always read as it is now.
 */
export interface AppRuntime<A = AnyActor> {
  /** What the app is called: `AppOptions.name`, or the root Actor's name. */
  readonly name: string;
  /**
   * The app's Runtime, the same through every Seek, Fork and start over, and a
   * new one after each `reopen`: `null` until the app is first mounted, and on
   * a server.
   *
   * Reach any Instance from its `root`, or straight `at` its Path.
   */
  readonly runtime: Runtime<A> | null;
  /** The Snapshot the Views draw instead of the Runtime, or `null` while they draw the Runtime. */
  readonly seeking: Snapshot<A> | null;
  /** Time Travel: draw a Snapshot through a Runtime in `mode: 'snapshot'`, while the Runtime runs on. */
  seek(snapshot: Snapshot<A>): void;
  /** Stop Seeking: draw the Runtime again. */
  toHead(): void;
  /** The Runtime becomes a Snapshot, its work starting again if it ran, and the Views draw it. */
  fork(snapshot: Snapshot<A>): void;
  /** Start the app over from init, with the root's Input read again, its work starting again. */
  startOver(): void;
  /**
   * Open the app again, as if the page were loaded anew, with its Layer built
   * again and a new Runtime from init.
   *
   * `before` runs once the Layer is built, before the app starts. The
   * Attachments stay; every service starts anew, where `startOver` keeps them.
   * Gives the new Runtime. It fails as `before` does, or when the app is not
   * mounted or its Layer cannot be built.
   */
  reopen(options?: ReopenOptions): Promise<Runtime<A>>;
  /** Run the Runtime again from what it holds. */
  start(): void;
  /** Stop all the Runtime's work; nothing can be Sent until it starts again. */
  stop(): void;
  /** What the last Seek, start, stop, Fork or start over failed at, and why, also logged; `null` once one succeeds. */
  readonly failure: Failure | null;
  /** Calls `listener` whenever anything here changes, the Runtime's Instances included; returns how to stop. */
  subscribe(listener: () => void): () => void;
}

/** How `reopen` opens the app again. */
export interface ReopenOptions {
  /** Run once the app's Layer is built again, before the app starts: a test's setup, say. */
  readonly before?: Effect.Effect<void, unknown>;
  /**
   * Services the app's Layer is built with, beside what it needs: read as it is
   * built, and by the app's own work after.
   *
   * Any Layer is one, since the Layer of nothing is the widest.
   */
  readonly provide?: Layer.Layer<never, never, never>;
  /** Whether the new Runtime runs at once, as by default; with `false`, it runs once started. */
  readonly running?: boolean;
}

export interface Failure {
  /** What it could not do, as logged: `start`, `fork`. */
  readonly what: string;
  readonly error: unknown;
}

export interface AppProps {
  readonly fallback?: ReactNode;
  /** A Snapshot to draw first, as a server drew it: taken only by an app not yet mounted that left none. */
  readonly saved?: SavedSnapshot;
  readonly onLazyView?: (view: LazyView<AnyActor>) => void;
}

const closingNow = new Map<AppRuntime, () => void>();

/**
 * A View as the app: its Actor's tree run on one Runtime, drawn as one React
 * component, `<App />`.
 *
 * What the tree Requires comes from `setup.layer`; leaving out a Capability is
 * a type error.
 */
export const app = <A extends AnyActor, S extends AnySetup = {}>(
  view: ViewOf<A>,
  setup?: S & AnySetup,
  ..._unmet: Unmet<A, ProvidedBy<S>>
) => {
  const options: AppOptions = setup ?? {};
  const layer = setup?.layer as Layer.Layer<any, never, never> | undefined;
  const actor = view.actor;
  const startFrom = options.input ?? view.input;
  const name = options.name ?? actor.name;

  const fresh = (): Snapshot<A> =>
    (Snapshot.init as (actor: AnyActor, input?: unknown) => Snapshot<A>)(
      actor,
      startFrom ? startFrom() : undefined,
    );
  const read = (saved: SavedSnapshot): Snapshot<A> => {
    try {
      return Snapshot.load(actor, saved);
    } catch (error) {
      console.warn(
        `[@kestack/kabuki] ${name} starts over: ${(error as Error).message}`,
      );
      return fresh();
    }
  };
  const own = () => (options.saved ? read(options.saved) : fresh());
  const adopt = (): Snapshot<A> => {
    const left = registry.left(name);
    if (!left) return own();
    if (left.actor === actor) return left.snapshot as Snapshot<A>;
    return read(Snapshot.save(left.actor, left.snapshot));
  };
  const idle = (snapshot: Snapshot<A>): Runtime<A> =>
    Runtime.make(actor, { snapshot, layer, running: false } as never);

  let mine: Runtime<A> | undefined;
  let runtime: Runtime<A> | null = null;
  let seeking: Snapshot<A> | null = null;
  let past: Runtime<A> | undefined;
  let failure: Failure | null = null;

  const listeners = new Set<() => void>();
  let seen: object | undefined;
  const changed = () => {
    seen = undefined;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };

  const mineOf = () => (mine ??= idle(adopt()));

  const given = new WeakMap<SavedSnapshot, Runtime<A>>();
  const givenOf = (saved: SavedSnapshot) => {
    let made = given.get(saved);
    if (!made) given.set(saved, (made = idle(read(saved))));
    return made;
  };
  const takesGiven = (
    saved: SavedSnapshot | undefined,
  ): saved is SavedSnapshot =>
    saved !== undefined && mounts === 0 && !registry.left(name);

  let mounting = 0;
  let reopened: Scope.Closeable | undefined;
  const release = () => {
    const scope = reopened;
    reopened = undefined;
    return scope
      ? Effect.runPromise(Scope.close(scope, Exit.void))
      : Promise.resolve();
  };

  let unfollow = () => {};
  const take = (next: Runtime<A> | null) => {
    unfollow();
    runtime = next;
    if (next) mine = next;
    unfollow = next ? next.subscribe(changed) : () => {};
    changed();
  };

  const fail = (what: string, error: unknown) => {
    console.error(`[@kestack/kabuki] ${name} could not ${what}:`, error);
    failure = { what, error };
    changed();
  };
  const succeeded = () => {
    if (failure === null) return;
    failure = null;
    changed();
  };
  const control = (what: string, run: () => Promise<void> | undefined) => {
    let running: Promise<void> | undefined;
    try {
      running = run();
    } catch (error) {
      return fail(what, error);
    }
    void Promise.resolve(running).then(succeeded, (error: unknown) =>
      fail(what, error),
    );
  };

  let mounts = 0;
  let closing = false;
  let detach = () => {};
  const mount = (saved: SavedSnapshot | undefined) => {
    const takes = takesGiven(saved);
    if (mounts++ === 0) {
      if (closing) {
        closing = false;
        closingNow.delete(anyApp);
      } else {
        if (takes) mine = givenOf(saved);
        open();
      }
    }
    return () => {
      if (--mounts > 0) return;
      closing = true;
      closingNow.set(anyApp, closeNow);
      queueMicrotask(closeNow);
    };
  };
  const closeNow = () => {
    closingNow.delete(anyApp);
    if (!closing) return;
    closing = false;
    close();
  };

  const open = () => {
    mounting++;
    let made: Runtime<A>;
    let shared = false;
    try {
      const before = registry.app(name);
      if (before && before !== anyApp) closingNow.get(before)?.();
      made = mineOf();
      const held = registry.app(name);
      shared = held !== undefined && held !== anyApp;
      if (shared) {
        console.error(
          `[@kestack/kabuki] two apps named ${name} are mounted at once; they cannot share a Snapshot`,
        );
        made = idle(own());
      }
    } catch (error) {
      return fail('start', error);
    }
    take(made);
    if (!shared) registry.claim(name, anyApp, actor, () => mineOf().snapshot);
    void made.start().catch((error: unknown) => fail('start', error));
    detach = attach();
  };

  const close = () => {
    mounting++;
    detach();
    detach = () => {};
    const last = runtime;
    registry.release(name, anyApp);
    toHead();
    mine = undefined;
    take(null);
    control('stop', () =>
      (last ? last.dispose() : Promise.resolve()).then(release),
    );
  };

  const seek = (snapshot: Snapshot<A>) => {
    try {
      if (!past)
        past = Runtime.make(actor as AnyActor, {
          snapshot: snapshot as Snapshot,
          mode: 'snapshot',
        }) as Runtime<A>;
      else
        void past.restore(snapshot).catch((error: unknown) => {
          if (seeking !== snapshot) return;
          seeking = null;
          fail('seek', error);
        });
    } catch (error) {
      return fail('seek', error);
    }
    seeking = snapshot;
    failure = null;
    changed();
  };

  const toHead = () => {
    if (seeking === null) return;
    seeking = null;
    changed();
  };

  const fork = (snapshot: Snapshot<A>) =>
    control('fork', () => {
      if (!runtime) return undefined;
      toHead();
      return runtime.restore(snapshot);
    });
  const startOver = () =>
    control('start over', () => {
      if (!runtime) return undefined;
      toHead();
      return runtime.restore(fresh());
    });

  let reopens: Promise<unknown> = Promise.resolve();
  const reopen = (reopening: ReopenOptions = {}): Promise<Runtime<A>> => {
    const turn = reopens.then(() => reopenNow(reopening));
    reopens = turn.catch(() => {});
    return turn;
  };
  const recover = () => {
    try {
      const made = idle(fresh());
      take(made);
      void made.start().catch((error: unknown) => fail('start', error));
    } catch (error) {
      console.error(
        `[@kestack/kabuki] ${name} could not open again after a failed reopen`,
        error,
      );
    }
  };
  const reopenNow = async (reopening: ReopenOptions): Promise<Runtime<A>> => {
    const at = mounting;
    let scope: Scope.Closeable | undefined;
    let ended: Runtime<A> | undefined;
    const unmounted = () => {
      if (mounting !== at)
        throw new Error(
          `[@kestack/kabuki] ${name} was unmounted while it reopened`,
        );
    };
    try {
      const last = runtime;
      if (!last)
        throw new Error(
          `[@kestack/kabuki] ${name} is not mounted, so it cannot reopen`,
        );
      toHead();
      await last.dispose();
      ended = last;
      await release();
      unmounted();
      scope = Effect.runSync(Scope.make());
      const built = (layer ?? Layer.empty) as Layer.Layer<any>;
      const context: Context.Context<any> = await Effect.runPromise(
        Layer.buildWithScope(
          reopening.provide
            ? Layer.provideMerge(built, reopening.provide)
            : built,
          scope,
        ),
      );
      const ran = reopening.before
        ? await Effect.runPromiseExit(reopening.before)
        : Exit.void;
      unmounted();
      const made: Runtime<A> = Runtime.make(actor, {
        snapshot: fresh(),
        layer: Layer.succeedContext(context),
        running: false,
      } as never);
      reopened = scope;
      scope = undefined;
      take(made);
      if (reopening.running !== false) await made.start();
      unmounted();
      if (Exit.isFailure(ran)) throw Cause.squash(ran.cause);
      succeeded();
      return made;
    } catch (error) {
      if (scope) await Effect.runPromise(Scope.close(scope, Exit.void));
      if (ended && runtime === ended) {
        take(null);
        if (mounting === at) recover();
      }
      fail('reopen', error);
      throw error;
    }
  };
  const start = () => control('start', () => runtime?.start());
  const stop = () => control('stop', () => runtime?.stop());

  const attach = () => {
    const stops = (options.attach ?? []).flatMap((attachment) => {
      try {
        return [attachment(anyApp)];
      } catch (error) {
        console.error(
          `[@kestack/kabuki] ${name} could not start an Attachment`,
          error,
        );
        return [];
      }
    });
    return () => {
      for (const stop of stops) {
        try {
          stop();
        } catch (error) {
          console.error(
            `[@kestack/kabuki] ${name} could not stop an Attachment`,
            error,
          );
        }
      }
    };
  };

  const live: AppRuntime<A> = {
    name,
    get runtime() {
      return runtime;
    },
    get seeking() {
      return seeking;
    },
    get failure() {
      return failure;
    },
    seek,
    toHead,
    fork,
    startOver,
    reopen,
    start,
    stop,
    subscribe,
  };

  const anyApp = live as unknown as AppRuntime;

  const readNow = () => (seen ??= {});
  const shown = () => (seeking !== null && past ? past : mine);

  const App = ({ fallback = null, saved, onLazyView }: AppProps) => {
    useEffect(() => mount(saved), []);
    const own = takesGiven(saved) ? givenOf(saved) : mineOf();
    useSyncExternalStore(subscribe, shown, shown);
    const drawn = seeking !== null && past ? past : own;
    const drawing = (
      <Suspense fallback={fallback}>
        <Drawn
          runtime={drawn}
          live={drawn !== past}
          view={view as ViewOf<any>}
        />
      </Suspense>
    );
    return onLazyView ? (
      <LazyContext value={onLazyView}>{drawing}</LazyContext>
    ) : (
      drawing
    );
  };

  return Object.assign(App, {
    displayName: name,
    useRuntime: (): AppRuntime<A> => {
      useSyncExternalStore(subscribe, readNow, readNow);
      return live;
    },
  });
};
