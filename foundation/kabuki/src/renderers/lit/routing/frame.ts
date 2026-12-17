import type { Held } from '../../../shared/app/index.ts';
import {
  outsideMount,
  warnNoOutlet,
} from '../../../shared/routing/mount/index.ts';
import type {
  ErrorProps,
  Frame,
  Joined,
  Mounted,
  RouterState,
  TreeParts,
} from '../../../shared/routing/mount/index.ts';
import type {
  RouteNode,
  RouterModel,
} from '../../../shared/routing/router/index.ts';
import type { Routes } from '../../../shared/routing/route/index.ts';
import { boundaries, boundary, nearest } from '../view/index.ts';
import type { Self } from '../view/index.ts';

interface Given {
  readonly self: Self;
}

type Layout<Match> = (
  given: Given & { readonly match: Match; readonly outlet: unknown },
) => unknown;

export interface Parts extends TreeParts {
  readonly layout: Layout<this['Match']>;
  readonly error: (given: Given & ErrorProps) => unknown;
  readonly notFound: (given: Given & { readonly path: string }) => unknown;
  readonly pending: unknown;
}

export type RouteView = (instance: Held) => unknown;

export type JoinedRoute = Joined<Parts, RouteView>;

export interface DrawnRouter extends Frame {
  readonly instance: Held;
  readonly shown: { current: RouterModel };
  readonly notFound: Parts['notFound'];
}

export const routers = new WeakMap<object, DrawnRouter>();

export const routerOf = (self: Self, what: string): DrawnRouter => {
  const router = nearest(routers, self.place.instance);
  if (!router) throw outsideMount(what);
  return router;
};

interface Here {
  readonly instance: Held;
  readonly route: JoinedRoute;
  drewOutlet: boolean;
}

export const heres = new WeakMap<object, Here>();

export const drawRoute = (
  self: Self,
  route: Mounted<Parts, RouteView>,
  instance: Held,
): unknown => {
  if (!heres.has(instance))
    heres.set(instance, { instance, route, drewOutlet: false });
  return boundary({
    instance,
    view: route.view,
    pending: route.pending,
    error: (failed) => route.error({ ...failed, self }),
  });
};

export const checkOutlet = (instance: Held): void => {
  const here = heres.get(instance);
  if (!here || here.drewOutlet || instance.stopped) return;
  const { view } = here.route.written;
  const waits = view && 'loaded' in view && !view.loaded;
  if (waits || boundaries.get(instance)?.failed) return;
  if ((instance.props as { readonly route: RouteNode }).route.child !== null)
    warnNoOutlet(here.route);
};

/**
 * The Router, read by a View: the current Route, `navigating`, and moves.
 *
 * The View is drawn again on each move.
 *
 * @example
 * const { route, push } = Router.state<typeof routes>(self);
 */
export const state = <R = Routes<any>>(self: Self): RouterState<R> => {
  const router = routerOf(self, 'Router.state');
  return router.state(
    self.place.read(
      [router.instance.subscribe],
      () => router.instance.model as RouterModel,
    ),
  );
};
