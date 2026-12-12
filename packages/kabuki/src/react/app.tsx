// oxlint-disable-next-line no-restricted-imports -- the app's one mount effect: counting mounts makes and lets go of the Runtime, which lives outside React.
import { Suspense, use, useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Cause, Effect, Exit, Layer, Scope } from 'effect';
import type { Context, Fiber } from 'effect';
import { Snapshot, History, Runtime } from '../core/index.ts';
import type { SavedHistory, Needs, AnyActor } from '../core/index.ts';
import { makeDrawn } from './drawn.ts';
import { rootOf } from './kabuki.tsx';
import { AppContext, LazyContext } from './draw/index.ts';
import type { DrawnApp, LazyView, ViewOf } from './draw/index.ts';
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
   * What the app is called: the History its last mount leaves is picked up by
   * the next mount of an app with this name, after a hot reload too.
   */
  readonly name?: string;
  /** A History saved before: the app is first drawn at its Head, and its Runtime carries on from there. */
  readonly saved?: SavedHistory;
  /**
   * The root's Input, read once, when the app first makes its History: not for
   * a saved History, nor one a hot reload left.
   */
  readonly input?: () => unknown;
  /**
   * How many entries its History keeps on the Head's Branch; the last 100 by
   * default, and `null` keeps every one.
   */
  readonly window?: number | null;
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
   * new one after each `reopen`: `null` until the app is first mounted and
   * drawn, and on a server.
   *
   * Reach any Instance from its `root`, or straight `at` its Address.
   */
  readonly runtime: Runtime<A> | null;
  /** The app's History: every entry its Runtime played, kept to the Window. */
  readonly history: History;
  /** How many entries the History keeps on the Head's Branch, or `null` for every one. */
  readonly window: number | null;
  /** Change the Window, and Compact the History to it now. */
  keep(window: number | null): void;
  /** The Step the Views draw, or `null` while they draw the Runtime's Snapshot. */
  readonly seeking: Step<A> | null;
  /**
   * Time Travel: draw the app right after an entry (`null`: the History's
   * start), on any Branch, while the Runtime stays where it is.
   */
  seek(entry: number | null): void;
  /** Stop Seeking: draw the Runtime's Snapshot again. */
  toHead(): void;
  /** Move the History's Head to an entry (`null`: its start): the Runtime follows the Snapshot there, its work starting again, and the next Message grows a new Branch. */
  fork(entry: number | null): void;
  /**
   * Start the app over from init, with the root's Input read again: a new
   * History with no entries, which the Runtime follows, its work starting
   * again.
   *
   * Where `fork(null)` goes to the History's start, which is init only until
   * the Window folds the oldest entries away, this always goes to init.
   */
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
  /** Run the Runtime again from its Snapshot. */
  start(): void;
  /** Stop all the Runtime's work; nothing can be Sent until it starts again. */
  stop(): void;
  /** What the last Seek, start, stop, Fork or start over failed at, and why, also logged; `null` once one succeeds. */
  readonly failure: Failure | null;
  /** Calls `listener` whenever anything here changes, the Runtime's Snapshot included; returns how to stop. */
  subscribe(listener: () => void): () => void;
}

/** How `reopen` opens the app again. */
export interface ReopenOptions {
  /** Run once the app's Layer is built again, before the app starts: a test's setup, say. */
  readonly before?: Effect.Effect<void, unknown>;
  /**
   * Services the app's Layer is built with, beside what it needs: read as it is
   * built.
   *
   * Any Layer is one, since the Layer of nothing is the widest.
   */
  readonly provide?: Layer.Layer<never, never, never>;
  /** Whether the new Runtime runs at once, as by default; with `false`, it runs once started. */
  readonly running?: boolean;
}

export interface Step<A = AnyActor> {
  readonly entry: number | null;
  /** Its Time: its Snapshot's. */
  readonly at: number;
  readonly snapshot: Snapshot<A>;
}

export interface Failure {
  /** What it could not do, as logged: `start`, `fork from 3`. */
  readonly what: string;
  readonly error: unknown;
}

/**
 * A View as the app: its Actor's tree run on one History, drawn as one React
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
  const RootView = view;
  const name = options.name ?? actor.name;
  const root = rootOf(actor);
  const app = {};

  const windowKey = `@kestack/kabuki:${name}:window`;
  const keptWindow = (): number | null => {
    const stored = readStored(windowKey);
    if (stored === 'all') return null;
    const count = Number(stored);
    if (stored !== undefined && Number.isInteger(count) && count >= 0)
      return count;
    return options.window === undefined ? 100 : options.window;
  };
  let written: number | null | undefined;
  const remember = (window: number | null) => {
    if (written === undefined) written = keptWindow();
    if (window === written) return;
    written = window;
    writeStored(windowKey, window === null ? 'all' : `${window}`);
  };

  const fresh = () =>
    History.init(Snapshot.init(actor, startFrom ? startFrom() : undefined));
  const read = (saved: SavedHistory) => {
    try {
      return History.load(actor, saved);
    } catch (error) {
      console.warn(
        `[@kestack/kabuki] ${name} starts over: ${(error as Error).message}`,
      );
      return fresh();
    }
  };
  const own = () => (options.saved ? read(options.saved) : fresh());
  const adopt = () => {
    const left = registry.left(name);
    if (!left) return own();
    if (left.actor === actor) return left.history;
    return read(History.save(left.actor, left.history));
  };

  let mine: Draw | undefined;
  let runtime: Runtime<A> | null = null;
  let history: History | undefined;
  let keeping: number | null | undefined;
  let seeking: Step<A> | null = null;
  let failure: Failure | null = null;

  const listeners = new Set<() => void>();
  let seen: Seen | undefined;
  const changed = () => {
    seen = undefined;
    for (const listener of listeners) listener();
  };
  const subscribe: DrawnApp['subscribe'] = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const makeDraw = (history: History, known?: Snapshot): Draw => {
    const draw: Draw = {
      history,
      first: known && { snapshot: known, replaying: fulfilled(known) },
      drawn: undefined!,
    };
    const now = () =>
      draw === mine
        ? (seeking?.snapshot ?? runtime?.snapshot ?? draw.first?.snapshot)
        : draw.first?.snapshot;
    draw.drawn = makeDrawn(
      actor.definition,
      now,
      () => draw.first?.snapshot,
      (address, message) => {
        if (draw === mine && seeking === null)
          runtime?.at(address)?.send(message as never, {
            kind: 'view',
            instance: address,
          });
      },
      subscribe,
      () => draw === mine && seeking === null,
    );
    return draw;
  };

  const whose = () => mine;
  const mineOf = () => (mine ??= makeDraw(adopt()));
  const historyNow = () => history ?? mineOf().history;
  const windowNow = () => (keeping === undefined ? keptWindow() : keeping);

  const given = new WeakMap<SavedHistory, Draw>();
  const givenOf = (saved: SavedHistory) => {
    let draw = given.get(saved);
    if (!draw) given.set(saved, (draw = makeDraw(read(saved))));
    return draw;
  };
  const takesGiven = (saved: SavedHistory | undefined): saved is SavedHistory =>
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
    unfollow = next
      ? next.subscribe((entries) => {
          if (history && entries.length > 0)
            history = History.compact(
              actor,
              History.add(history, entries),
              windowNow(),
            );
          changed();
        })
      : () => {};
    changed();
  };

  const fail = (what: string, error: unknown) => {
    console.error(`[@kestack/kabuki] ${name} could not ${what}:`, error);
    failure = { what, error };
    changed();
  };
  const control = (what: string, run: () => Promise<void> | undefined) => {
    let running: Promise<void> | undefined;
    try {
      running = run();
    } catch (error) {
      return fail(what, error);
    }
    void Promise.resolve(running).then(
      () => {
        if (failure === null) return;
        failure = null;
        changed();
      },
      (error: unknown) => fail(what, error),
    );
  };

  const firstDraw = (draw: Draw): FirstDraw => {
    if (draw.first) return draw.first;
    const { history } = draw;
    const first: FirstDraw = { snapshot: undefined, replaying: undefined! };
    first.replaying =
      history.head === null || History.entries(history).length <= 1
        ? fulfilled((first.snapshot = History.snapshot(actor, history)))
        : tracked(
            Effect.runPromise(History.replay(actor, history)).then(
              (snapshot) => {
                first.snapshot = snapshot;
                changed();
                return snapshot;
              },
            ),
          );
    return (draw.first = first);
  };

  const waitForFirstDraw = (draw: Draw) => {
    use(firstDraw(draw).replaying);
  };

  let mounts = 0;
  let close = () => {};
  const mount = (saved: SavedHistory | undefined) => {
    if (takesGiven(saved)) mine = givenOf(saved);
    if (mounts++ === 0) {
      if (!registry.claim(name, app, actor, historyNow)) {
        console.error(
          `[@kestack/kabuki] two apps named ${name} are mounted at once; they cannot share a History`,
        );
        mine = makeDraw(own());
        changed();
      }
      let open = true;
      close = () => {
        open = false;
      };
      const draw = mineOf();
      firstDraw(draw).replaying.then(
        () => {
          if (open) close = run(draw);
        },
        (error: unknown) => {
          console.error(
            `[@kestack/kabuki] ${name} could not be drawn, so its Runtime was not made`,
            error,
          );
        },
      );
    }
    return () => {
      if (--mounts === 0) {
        registry.release(name, app);
        close();
      }
    };
  };

  const run = (draw: Draw): (() => void) => {
    mounting++;
    try {
      keeping = keptWindow();
      history = History.compact(actor, draw.history, keeping);
      const made: Runtime<A> = Runtime.make(actor, {
        snapshot: History.snapshot(actor, history),
        layer,
        running: false,
      } as never);
      take(made);
      void made.start().catch((error: unknown) => fail('start', error));
    } catch (error) {
      history = undefined;
      fail('start', error);
      return () => {};
    }
    const detach = attach();
    return () => {
      mounting++;
      detach();
      const last = runtime;
      mine = makeDraw(
        historyNow(),
        last ? last.snapshot : History.snapshot(actor, historyNow()),
      );
      toHead();
      take(null);
      history = undefined;
      control('stop', () =>
        (last ? last.dispose() : Promise.resolve()).then(release),
      );
    };
  };

  let seeks: Fiber.Fiber<void> | undefined;
  const seek = (entry: number | null) => {
    seeks?.interruptUnsafe();
    seeks = undefined;
    const from = historyNow();
    if (entry !== null && !History.entry(from, entry))
      return fail(
        `seek ${entry}`,
        new RangeError(`[@kestack/kabuki] no History entry ${entry}`),
      );
    seeks = Effect.runFork(
      History.replay(actor, from, entry).pipe(
        Effect.map((snapshot) => {
          seeking = { entry, at: snapshot.at, snapshot };
          if (failure !== null) failure = null;
          changed();
        }),
      ),
    );
  };

  const toHead = () => {
    seeks?.interruptUnsafe();
    seeks = undefined;
    if (seeking === null) return;
    seeking = null;
    changed();
  };

  const fork = (entry: number | null) =>
    control(`fork from ${entry ?? 'the start'}`, () => {
      if (!runtime || !history) return undefined;
      const moved = History.move(history, entry);
      toHead();
      history = History.compact(actor, moved, windowNow());
      return runtime.follow(History.snapshot(actor, history), {
        restart: true,
      });
    });
  const startOver = () =>
    control('start over', () => {
      if (!runtime || !history) return undefined;
      toHead();
      history = fresh();
      return runtime.follow(History.snapshot(actor, history), {
        restart: true,
      });
    });
  let reopens: Promise<unknown> = Promise.resolve();
  const reopen = (reopening: ReopenOptions = {}): Promise<Runtime<A>> => {
    const turn = reopens.then(() => reopenNow(reopening));
    reopens = turn.catch(() => {});
    return turn;
  };
  const recover = () => {
    try {
      history = fresh();
      const made: Runtime<A> = Runtime.make(actor, {
        snapshot: History.snapshot(actor, history),
        layer,
        running: false,
      } as never);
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
      if (!last || !history)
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
          reopening.provide ? Layer.provide(built, reopening.provide) : built,
          scope,
        ),
      );
      const ran = reopening.before
        ? await Effect.runPromiseExit(reopening.before)
        : Exit.void;
      unmounted();
      history = fresh();
      const made: Runtime<A> = Runtime.make(actor, {
        snapshot: History.snapshot(actor, history),
        layer: Layer.succeedContext(context),
        running: false,
      } as never);
      reopened = scope;
      scope = undefined;
      take(made);
      if (reopening.running !== false) await made.start();
      unmounted();
      if (Exit.isFailure(ran)) throw Cause.squash(ran.cause);
      if (failure !== null) {
        failure = null;
        changed();
      }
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
  const keep = (next: number | null) => {
    const kept = History.compact(actor, historyNow(), next);
    keeping = next;
    remember(next);
    if (history) history = kept;
    changed();
  };
  const start = () => control('start', () => runtime?.start());
  const stop = () => control('stop', () => runtime?.stop());

  const attach = () => {
    const stops = (options.attach ?? []).flatMap((attachment) => {
      try {
        return [attachment(live as AppRuntime)];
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

  const readNow = () =>
    (seen ??= { runtime, seeking, failure, history: historyNow() });

  const live: AppRuntime<A> = {
    name,
    get runtime() {
      return runtime;
    },
    get history() {
      return historyNow();
    },
    get window() {
      return windowNow();
    },
    keep,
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

  const Drawn = ({ draw }: { readonly draw: Draw }) => {
    waitForFirstDraw(draw);
    return (
      <AppContext value={draw.drawn}>
        <RootView instance={root} />
      </AppContext>
    );
  };

  const App = ({ fallback = null, saved, onLazyView }: AppProps) => {
    useEffect(() => mount(saved), []);
    useSyncExternalStore(subscribe, whose, whose);
    const draw = takesGiven(saved) ? givenOf(saved) : mineOf();
    const drawn = (
      <Suspense fallback={fallback}>
        <Drawn draw={draw} />
      </Suspense>
    );
    return onLazyView ? (
      <LazyContext value={onLazyView}>{drawn}</LazyContext>
    ) : (
      drawn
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

export interface AppProps {
  readonly fallback?: ReactNode;
  readonly saved?: SavedHistory;
  readonly onLazyView?: (view: LazyView<AnyActor>) => void;
}

interface Draw {
  readonly history: History;
  first: FirstDraw | undefined;
  drawn: DrawnApp;
}

interface Seen {
  readonly runtime: unknown;
  readonly seeking: unknown;
  readonly failure: Failure | null;
  readonly history: History;
}

interface FirstDraw {
  snapshot: Snapshot | undefined;
  replaying: Thenable<Snapshot>;
}

type Thenable<T> = Promise<T>;

const fulfilled = <T,>(value: T): Thenable<T> =>
  Object.assign(Promise.resolve(value), { status: 'fulfilled', value });

const tracked = <T,>(promise: Promise<T>): Thenable<T> => {
  const thenable = Object.assign(promise, { status: 'pending' });
  promise.then(
    (value) => Object.assign(thenable, { status: 'fulfilled', value }),
    (reason: unknown) =>
      Object.assign(thenable, { status: 'rejected', reason }),
  );
  return thenable;
};

const readStored = (key: string) => {
  try {
    return globalThis.localStorage?.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
};

const writeStored = (key: string, value: string) => {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {}
};
