// oxlint-disable-next-line no-restricted-imports -- a link watches its hover and its place on screen, and a blocker listens to the page closing: each only an effect may do.
import { Component, createContext, Suspense, use, useEffect } from 'react';
import { useRef, useState, useSyncExternalStore } from 'react';
import type {
  AnchorHTMLAttributes,
  ComponentType,
  MouseEvent,
  ReactNode,
} from 'react';
import type { AnyActor, LiveInstance } from '../../../core/index.ts';
import { useLive } from '../../../react/index.ts';
import type { Metadata, RouteOf, Routes } from '../route/index.ts';
import { attempt, register, saveScroll } from '../router/index.ts';
import type {
  AnyRoute,
  Blocker,
  Move,
  MoveOptions,
  RouteNode,
  RouterModel,
  readerOf,
} from '../router/index.ts';
import { metadataAt } from './effects.ts';

/** What a Route's error View is handed: what failed, and how to try again. */
export interface ErrorProps {
  readonly error: unknown;
  readonly retry: () => void;
}

export interface Mounted {
  readonly name: string;
  readonly key: string;
  readonly actor: AnyActor;
  readonly View: ComponentType<{ readonly instance: LiveInstance<any> }>;
  readonly error: ComponentType<ErrorProps>;
  readonly pending: ReactNode;
  readonly children: ReadonlyMap<string, Mounted>;
  readonly preload: () => Promise<void>;
}

type Message = { readonly _tag: string; readonly [field: string]: unknown };

export interface Frame {
  readonly routes: Routes<any>;
  readonly reader: ReturnType<typeof readerOf>;
  readonly send: (message: Message) => void;
  readonly latest: { current: RouterModel };
  readonly notFound: ComponentType<{ readonly path: string }>;
  readonly preload: (to: AnyRoute) => void;
}

export const FrameContext = createContext<Frame | undefined>(undefined);
export const ModelContext = createContext<RouterModel | undefined>(undefined);

interface Here {
  readonly instance: LiveInstance<any>;
  readonly node: Mounted;
  readonly drew: { current: boolean };
}

export const HereContext = createContext<Here | undefined>(undefined);

const outside = (what: string) =>
  new Error(
    `[@kestack/kabuki/routing] ${what} is drawn outside an app made by Router.mount`,
  );

const useFrame = (what: string): Frame => {
  const frame = use(FrameContext);
  if (!frame) throw outside(what);
  return frame;
};

export const DefaultError = ({ error }: ErrorProps) => (
  <p role="alert">{error instanceof Error ? error.message : String(error)}</p>
);

export const DefaultNotFound = ({ path }: { readonly path: string }) => (
  <p>Not found: {path}</p>
);

interface BoundaryProps {
  readonly fallback: ComponentType<ErrorProps>;
  readonly children: ReactNode;
}

export class Boundary extends Component<
  BoundaryProps,
  { readonly failed: boolean; readonly error: unknown }
> {
  override state = { failed: false, error: undefined as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error };
  }
  override render() {
    const Fallback = this.props.fallback;
    return this.state.failed ? (
      <Fallback
        error={this.state.error}
        retry={() => this.setState({ failed: false, error: undefined })}
      />
    ) : (
      this.props.children
    );
  }
}

/** Why a Route's Static Data did not load, as its error View is handed it. */
export class NotLoaded extends Error {
  constructor(
    readonly url: string,
    message: string,
  ) {
    super(message);
    this.name = 'NotLoaded';
  }
}

const read = <T,>(instance: LiveInstance<any>, pick: () => T): T =>
  useSyncExternalStore(instance.subscribe, pick, pick);

/**
 * Where a View draws the Route under its own: that Route's View, its pending
 * element while its Static Data loads, its error View if it failed, or
 * `fallback` when there is none, as at a parent's own index.
 */
export function Outlet({ fallback = null }: { readonly fallback?: ReactNode }) {
  const here = use(HereContext);
  const frame = useFrame('Router.Outlet');
  if (!here) throw outside('Router.Outlet');
  here.drew.current = true;
  const { instance, node } = here;
  const props = read(instance, () => instance.props) as {
    readonly route: RouteNode;
  };
  const children = read(instance, () => instance.children) as Readonly<
    Record<string, LiveInstance<any> | undefined>
  >;
  const child = props.route.child;
  if (!child) {
    const NotFound = frame.notFound;
    return props.route.notFound === null ? (
      fallback
    ) : (
      <NotFound path={props.route.notFound} />
    );
  }
  const below = node.children.get(
    child.name.slice(child.name.lastIndexOf('.') + 1),
  );
  if (!below) return fallback;
  const data = child.data;
  if (data?._tag === 'Failed') {
    const Failed = below.error;
    return (
      <Failed
        error={new NotLoaded(data.url, data.message)}
        retry={() => frame.send({ _tag: 'Retried', url: data.url })}
      />
    );
  }
  const kid = children[below.key];
  if (data?._tag === 'Loading' || !kid) return below.pending;
  return (
    <Boundary key={kid.path + ':' + idOf(kid)} fallback={below.error}>
      <Suspense fallback={below.pending}>
        <below.View instance={kid} />
      </Suspense>
    </Boundary>
  );
}

const ids = new WeakMap<object, number>();
let made = 0;
const idOf = (instance: object) => {
  let id = ids.get(instance);
  if (id === undefined) ids.set(instance, (id = made++));
  return id;
};

const routeOf = (model: RouterModel) => model.entries[model.at]!;

const sameParams = (a: AnyRoute, b: AnyRoute) =>
  JSON.stringify((a as { params?: unknown }).params) ===
  JSON.stringify((b as { params?: unknown }).params);

const under = (
  current: AnyRoute | null,
  to: AnyRoute,
  exact: boolean,
): boolean => {
  if (!current || current._tag !== to._tag || !sameParams(current, to))
    return false;
  const below = (to as { child?: AnyRoute | null }).child ?? null;
  const here = (current as { child?: AnyRoute | null }).child ?? null;
  return below === null ? !exact || here === null : under(here, below, exact);
};

const moverOf = (frame: Frame) => {
  const move = (to: AnyRoute, options: MoveOptions, replace: boolean) => {
    const url = frame.routes.path(
      to as never,
      options.hash === undefined ? {} : { hash: options.hash },
    );
    attempt({ url, kind: replace ? 'replace' : 'push' }, () => {
      saveScroll(routeOf(frame.latest.current).key);
      frame.send({
        _tag: 'Pushed',
        url,
        replace,
        ...(options.resetScroll === false ? { resetScroll: false } : {}),
      });
    });
  };
  return {
    push: (to: AnyRoute, options: MoveOptions = {}) => move(to, options, false),
    replace: (to: AnyRoute, options: MoveOptions = {}) =>
      move(to, options, true),
    back: () => frame.send({ _tag: 'Went', by: -1 }),
    forward: () => frame.send({ _tag: 'Went', by: 1 }),
    go: (by: number) => frame.send({ _tag: 'Went', by }),
    preload: (to: AnyRoute) => frame.preload(to),
  };
};

type RouteIn<R> = R extends { readonly '~children'?: infer C }
  ? RouteOf<NonNullable<C>>
  : AnyRoute;

/** The Router as a component reads it. */
export interface RouterState<R = Routes<any>> {
  /** The current Route; null when the URL names none. */
  readonly route: RouteIn<R> | null;
  /** The path that names no Route, or null. */
  readonly notFound: string | null;
  /** Whether the current Route's Static Data is still loading. */
  readonly navigating: boolean;
  /** The current Route's Metadata, root to leaf, worked out from its Static Data once it has arrived: what the head shows. */
  readonly metadata: Metadata;
  readonly move: Move;
  /** Whether `back()` stays in the app: an entry the Router made is before this one. */
  readonly canGoBack: boolean;
  /** Whether `forward()` stays in the app: an entry the Router made is after this one. */
  readonly canGoForward: boolean;
  push(to: RouteIn<R>, options?: MoveOptions): void;
  replace(to: RouteIn<R>, options?: MoveOptions): void;
  back(): void;
  forward(): void;
  go(delta: number): void;
  /** Load a Route's lazy Views and Static Data, for a move that may come. */
  preload(to: RouteIn<R>): void;
  /** A Route's URL. */
  href(to: RouteIn<R>, options?: { readonly hash?: string }): string;
}

/** The Router, for a component drawn inside a mounted app: `useRouter<typeof routes>()`. */
export const useRouter = <R = Routes<any>,>(): RouterState<R> => {
  const frame = useFrame('useRouter');
  const model = use(ModelContext)!;
  const entry = routeOf(model);
  return {
    route: entry.route as RouteIn<R> | null,
    notFound: entry.notFound,
    navigating: frame.reader.missing(model).length > 0,
    metadata: metadataAt(frame.routes, model),
    move: model.move,
    canGoBack: model.at > 0,
    canGoForward: model.at < model.entries.length - 1,
    ...moverOf(frame),
    href: (to, options = {}) => frame.routes.path(to as never, options),
  };
};

/**
 * Stops a move while `when` says so, Back and Forward included, until the user says.
 *
 * `proceed` makes the move, `reset` drops it. While `when` is `true`, closing
 * the page asks first.
 */
export const useBlocker = (
  when: boolean | ((to: { url: string; kind: Move['kind'] }) => boolean),
): Blocker => {
  const live = useLive();
  const [blocker, show] = useState<Blocker>({ state: 'idle' });
  const latest = useRef(when);
  latest.current = when;
  useEffect(
    () => (live ? register({ when: () => latest.current, show }) : undefined),
    [live],
  );
  const always = when === true;
  useEffect(() => {
    if (!live || !always) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    addEventListener('beforeunload', ask);
    return () => removeEventListener('beforeunload', ask);
  }, [live, always]);
  return blocker;
};

export type LinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
> & {
  /** Where it goes: a Route, never a string. */
  readonly to: AnyRoute;
  readonly replace?: boolean;
  /** The element it goes to, by id. */
  readonly hash?: string;
  /** `false`: the move leaves the page scrolled as it is. */
  readonly resetScroll?: boolean;
  /** When it loads its Route's lazy Views and Static Data: on hover or focus, once in view, or never. */
  readonly preload?: 'intent' | 'viewport' | false;
  /** `data-active` only for this very Route, not one under it. */
  readonly exact?: boolean;
};

const INTENT = 50;

const plain = (event: MouseEvent<HTMLAnchorElement>, target?: string) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey &&
  (!target || target === '_self');

/**
 * A link to a Route, drawn as a plain `<a href>`.
 *
 * A new tab and a crawler see the real URL; a plain click moves the app. It
 * has `data-active` when the current Route is it or under it.
 */
export function Link({
  to,
  replace = false,
  hash,
  resetScroll,
  preload = 'intent',
  exact = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onTouchStart,
  ...rest
}: LinkProps) {
  const frame = useFrame('Router.Link');
  const model = use(ModelContext)!;
  const ref = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(to);
  latest.current = to;
  const href = frame.routes.path(
    to as never,
    hash === undefined ? {} : { hash },
  );
  const active = under(routeOf(model).route, to, exact);

  useEffect(() => {
    const link = ref.current;
    if (
      preload !== 'viewport' ||
      !link ||
      typeof IntersectionObserver === 'undefined'
    )
      return;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      frame.preload(latest.current);
    });
    seen.observe(link);
    return () => seen.disconnect();
  }, [preload, href, frame]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const now = () => {
    if (preload === 'intent') frame.preload(latest.current);
  };
  return (
    <a
      {...rest}
      ref={ref}
      href={href}
      {...(active ? { 'data-active': '' } : {})}
      onClick={(event) => {
        onClick?.(event);
        if (!plain(event, rest.target)) return;
        event.preventDefault();
        const mover = moverOf(frame);
        const options = {
          ...(hash === undefined ? {} : { hash }),
          ...(resetScroll === undefined ? {} : { resetScroll }),
        };
        if (replace) mover.replace(to, options);
        else mover.push(to, options);
      }}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        if (preload !== 'intent') return;
        clearTimeout(timer.current);
        timer.current = setTimeout(now, INTENT);
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event);
        clearTimeout(timer.current);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        now();
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event);
        now();
      }}
    />
  );
}
