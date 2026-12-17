import type { Metadata, RouteOf, Routes } from '../route/index.ts';
import { attempt, saveScroll } from '../router/index.ts';
import type {
  AnyRoute,
  Entry,
  Move,
  MoveOptions,
  RouterModel,
} from '../router/index.ts';
import { metadataAt } from './head.ts';
import type { MountedTree } from './tree.ts';

type RouteIn<R> = R extends { readonly '~children'?: infer C }
  ? RouteOf<NonNullable<C>>
  : AnyRoute;

/** The moves of the Router, for a component. */
interface Moves<To> {
  push(to: To, options?: MoveOptions): void;
  replace(to: To, options?: MoveOptions): void;
  back(): void;
  forward(): void;
  go(delta: number): void;
  /** Load a Route's lazy Views and Static Data, for a move that may come. */
  preload(to: To): void;
  /** A Route's URL. */
  href(to: To, options?: { readonly hash?: string }): string;
}

/** The Router as a component reads it. */
export interface RouterState<R = Routes<any>> extends Moves<RouteIn<R>> {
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
}

export interface Frame {
  readonly moves: Moves<AnyRoute>;
  retry(url: string): void;
  navigating(model: RouterModel): boolean;
  state(model: RouterModel): RouterState<any>;
}

type Send = (message: {
  readonly _tag: string;
  readonly [field: string]: unknown;
}) => void;

export const entryOf = (model: RouterModel): Entry => model.entries[model.at]!;

export const frameOf = (
  { routes, reader, preloadViews }: MountedTree<any, any>,
  send: Send,
  shown: { readonly current: RouterModel },
): Frame => {
  const href: Moves<AnyRoute>['href'] = (to, options = {}) =>
    routes.path(to as never, options);
  const move = (to: AnyRoute, options: MoveOptions, replace: boolean) => {
    const url = href(
      to,
      options.hash === undefined ? {} : { hash: options.hash },
    );
    attempt({ url, kind: replace ? 'replace' : 'push' }, () => {
      saveScroll(entryOf(shown.current).key);
      send({
        _tag: 'Pushed',
        url,
        replace,
        ...(options.resetScroll === false ? { resetScroll: false } : {}),
      });
    });
  };
  const go = (by: number) => send({ _tag: 'Went', by });
  const moves: Moves<AnyRoute> = {
    push: (to, options = {}) => move(to, options, false),
    replace: (to, options = {}) => move(to, options, true),
    back: () => go(-1),
    forward: () => go(1),
    go,
    preload: (to) => {
      void preloadViews(to).catch(() => {});
      const urls = reader
        .urlsOf(to)
        .filter((url) => !(url in shown.current.data));
      if (urls.length > 0) send({ _tag: 'Preloading', urls });
    },
    href,
  };
  const navigating = (model: RouterModel) => reader.missing(model).length > 0;
  return {
    moves,
    retry: (url) => send({ _tag: 'Retried', url }),
    navigating,
    state: (model) => {
      const entry = entryOf(model);
      return {
        route: entry.route as never,
        notFound: entry.notFound,
        navigating: navigating(model),
        metadata: metadataAt(routes, model),
        move: model.move,
        canGoBack: model.at > 0,
        canGoForward: model.at < model.entries.length - 1,
        ...moves,
      };
    },
  };
};
