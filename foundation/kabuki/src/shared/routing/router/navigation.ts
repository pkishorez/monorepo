import { Context, Data, Effect, Option, Schema } from 'effect';
import { Command } from '../../../core/index.ts';

/** Any Route value: one level, tagged by its key. */
export type AnyRoute = { readonly _tag: string };

/** How the Router's current entry last changed. */
export type MoveKind = 'load' | 'push' | 'replace' | 'back' | 'forward';

/** What a push or replace may say besides where it goes. */
export interface MoveOptions {
  /** The element it goes to on the page, by id: the URL ends `#hash`. */
  readonly hash?: string;
  /** `false`: the move leaves the page scrolled as it is. */
  readonly resetScroll?: boolean;
}

/** Why a Static Data file did not load: `NotFound` for a 404. */
export class StaticDataError extends Data.TaggedError('StaticDataError')<{
  readonly reason: 'NotFound' | 'Failed';
  readonly url: string;
  readonly message: string;
}> {}

export interface StaticDataShape {
  /** The file's JSON: one fetch per url at a time, a preloaded one kept 30 s. */
  readonly get: (url: string) => Effect.Effect<unknown, StaticDataError>;
  /** Start loading the file, for a move that may come. */
  readonly preload: (url: string) => void;
}

/** Where Static Data comes from: `fetch` by default; a test or a story gives its own. */
export class StaticData extends Context.Service<StaticData, StaticDataShape>()(
  '@kestack/kabuki/routing/StaticData',
) {}

const KEPT = 30_000;

export const fetched = (): StaticDataShape => {
  const loading = new Map<string, Promise<unknown>>();
  const kept = new Map<string, { at: number; json: Promise<unknown> }>();
  const load = (url: string) => {
    const was = loading.get(url);
    if (was) return was;
    const json = fetch(url, { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok)
          throw new StaticDataError({
            reason: response.status === 404 ? 'NotFound' : 'Failed',
            url,
            message: `${url} answered ${response.status}`,
          });
        return (await response.json()) as unknown;
      })
      .finally(() => loading.delete(url));
    loading.set(url, json);
    return json;
  };
  return {
    get: (url) =>
      Effect.tryPromise({
        try: () => {
          const preloaded = kept.get(url);
          kept.delete(url);
          return preloaded && Date.now() - preloaded.at < KEPT
            ? preloaded.json
            : load(url);
        },
        catch: (error) =>
          error instanceof StaticDataError
            ? error
            : new StaticDataError({
                reason: 'Failed',
                url,
                message: error instanceof Error ? error.message : String(error),
              }),
      }),
    preload: (url) => {
      const json = load(url);
      json.catch(() => kept.delete(url));
      kept.set(url, { at: Date.now(), json });
    },
  };
};

let shared: StaticDataShape | undefined;

export const pageStaticData = (): StaticDataShape => (shared ??= fetched());

export const staticData: Effect.Effect<StaticDataShape> = Effect.map(
  Effect.serviceOption(StaticData),
  Option.getOrElse(pageStaticData),
);

/** Where a move goes, as a blocker is asked about it. */
export interface Destination {
  readonly url: string;
  readonly kind: MoveKind;
}

/** What `useBlocker` gives: idle, or a move it holds until `proceed` or `reset`. */
export type Blocker =
  | { readonly state: 'idle' }
  | {
      readonly state: 'blocked';
      readonly to: Destination;
      proceed(): void;
      reset(): void;
    };

export interface Registered {
  readonly when: () => boolean | ((to: Destination) => boolean);
  readonly show: (blocker: Blocker) => void;
}

const IDLE: Blocker = { state: 'idle' };
const registered = new Set<Registered>();
let holding: { readonly by: Registered; readonly drop: () => void } | null =
  null;

export const register = (blocker: Registered): (() => void) => {
  registered.add(blocker);
  return () => {
    registered.delete(blocker);
    if (holding?.by === blocker) holding.drop();
  };
};

export const blockerFor = (to: Destination): Registered | undefined =>
  [...registered].find((blocker) => {
    const when = blocker.when();
    return typeof when === 'function' ? when(to) : when;
  });

export const hold = (
  by: Registered,
  to: Destination,
  proceed: () => void,
  drop: () => void = () => {},
): void => {
  holding?.drop();
  const settle = () => {
    if (holding?.by === by) holding = null;
    by.show(IDLE);
  };
  holding = {
    by,
    drop: () => {
      settle();
      drop();
    },
  };
  by.show({
    state: 'blocked',
    to,
    proceed: () => {
      settle();
      proceed();
    },
    reset: () => {
      settle();
      drop();
    },
  });
};

export const attempt = (
  to: Destination,
  go: () => void,
  drop?: () => void,
): void => {
  const by = blockerFor(to);
  if (by) hold(by, to, go, drop);
  else go();
};

export const attempted = (to: Destination): Effect.Effect<boolean> =>
  Effect.callback<boolean>((resume) =>
    attempt(
      to,
      () => resume(Effect.succeed(true)),
      () => resume(Effect.succeed(false)),
    ),
  );

export const askBeforeClose = (): (() => void) => {
  const ask = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = '';
  };
  addEventListener('beforeunload', ask);
  return () => removeEventListener('beforeunload', ask);
};

const SCROLL = 'kabuki:scroll:';
const SCROLL_ID = 'data-scroll-id';

export type Positions = Readonly<
  Record<string, readonly [x: number, y: number]>
>;

export const saveScroll = (key: string): void => {
  if (typeof document === 'undefined') return;
  const positions: Record<string, readonly [number, number]> = {
    window: [scrollX, scrollY],
  };
  for (const element of document.querySelectorAll(`[${SCROLL_ID}]`))
    positions[`#${element.getAttribute(SCROLL_ID)}`] = [
      element.scrollLeft,
      element.scrollTop,
    ];
  try {
    sessionStorage.setItem(`${SCROLL}${key}`, JSON.stringify(positions));
  } catch {}
};

export const savedScroll = (key: string): Positions | null => {
  try {
    const saved: unknown = JSON.parse(
      globalThis.sessionStorage?.getItem(`${SCROLL}${key}`) ?? 'null',
    );
    return saved && typeof saved === 'object' ? (saved as Positions) : null;
  } catch {
    return null;
  }
};

export const scrolledElement = (name: string): Element | undefined =>
  [...document.querySelectorAll(`[${SCROLL_ID}]`)].find(
    (element) => `#${element.getAttribute(SCROLL_ID)}` === name,
  );

/**
 * The Capability the Router Provides to everything below it: each move is
 * checked by the blockers, then one Message to the Router.
 */
export class Navigation extends Context.Service<
  Navigation,
  {
    readonly push: (to: AnyRoute, options?: MoveOptions) => Effect.Effect<void>;
    readonly replace: (
      to: AnyRoute,
      options?: MoveOptions,
    ) => Effect.Effect<void>;
    readonly back: Effect.Effect<void>;
    readonly forward: Effect.Effect<void>;
    readonly go: (delta: number) => Effect.Effect<void>;
    /** Load a Route's lazy Views and its Static Data, for a move that may come. */
    readonly preload: (to: AnyRoute) => Effect.Effect<void>;
  }
>()('@kestack/kabuki/routing/Navigation') {}

const moving = {
  route: Schema.Struct({ _tag: Schema.String }),
  hash: Schema.optionalKey(Schema.String),
  resetScroll: Schema.optionalKey(Schema.Boolean),
};

const pushing = Command.make('push', {
  args: moving,
  run: ({ route, ...options }) =>
    Navigation.use((navigation) => navigation.push(route, options)),
});
const replacing = Command.make('replace', {
  args: moving,
  run: ({ route, ...options }) =>
    Navigation.use((navigation) => navigation.replace(route, options)),
});
const backing = Command.make('back', {
  run: () => Navigation.use((navigation) => navigation.back),
});
const forwarding = Command.make('forward', {
  run: () => Navigation.use((navigation) => navigation.forward),
});
const preloading = Command.make('preload', {
  args: { route: moving.route },
  run: ({ route }) => Navigation.use((navigation) => navigation.preload(route)),
});

export const commands = {
  push: (to: AnyRoute, options: MoveOptions = {}) =>
    pushing({ route: to, ...options }),
  replace: (to: AnyRoute, options: MoveOptions = {}) =>
    replacing({ route: to, ...options }),
  back: () => backing(),
  forward: () => forwarding(),
  preload: (to: AnyRoute) => preloading({ route: to }),
};
