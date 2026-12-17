import type { AnyActor, LiveInstance } from '../../../core/index.ts';
import { drawnOf } from '../../../shared/app/index.ts';
import type { AnyView, Held } from '../../../shared/app/index.ts';
import {
  frameOf,
  headOf,
  mountRoutes,
  scrollKeeper,
  warnNoOutlet,
  writeHead,
} from '../../../shared/routing/mount/index.ts';
import type {
  ChildrenIn,
  LooseRoot,
  MountedRoutes,
  NeedsIn,
  RouterOf,
  StrictRoot,
  Written,
} from '../../../shared/routing/mount/index.ts';
import type { Routes } from '../../../shared/routing/route/index.ts';
import type {
  Navigation,
  RouteNode,
  RouterModel,
} from '../../../shared/routing/router/index.ts';
import { View, keyed, livePart, part } from '../view/index.ts';
import type { Drawn, Part, ViewOf } from '../view/index.ts';
import { FRAME, HERE } from './frame.ts';
import type {
  Here,
  JoinedRoute,
  Parts,
  RouteView,
  RouterFrame,
} from './frame.ts';
import { defaultError, defaultNotFound, guarded, outlet } from './outlet.ts';

/** What `Router.mount` gives: the Router's View, to draw or make into an app, with its Routes. */
export type Routed<R, N = never> = ViewOf<RouterOf<N>> & MountedRoutes<R>;

const drawerOf = (route: JoinedRoute): RouteView => {
  const { view, layout } = route.written;
  if (view) return view as unknown as RouteView;
  return View.make(route.actor, ({ props }) =>
    layout
      ? layout({ match: route.match(props.route), children: outlet() })
      : outlet(),
  );
};

const drawRoute = (
  part: Part,
  instance: LiveInstance<any>,
  route: JoinedRoute,
  draw: RouteView,
): Drawn => {
  const here = part.keep('here', (): Here => ({
    instance,
    route,
    drew: false,
  }));
  part.provide(HERE, here);
  const isOver = () =>
    (instance.props as { readonly route: RouteNode }).route.child !== null;
  const over = isOver();
  part.watch(instance.subscribe, () => isOver() !== over);
  if (over)
    part.later(() => {
      if (!here.drew) warnNoOutlet(route);
    });
  return draw(instance);
};

const viewOf = (route: JoinedRoute): RouteView => {
  const draw = drawerOf(route);
  return (instance) =>
    part('kabuki-route', drawRoute, [instance, route, draw], keyed(instance));
};

const followPage = (
  part: Part,
  routes: Routes<any>,
  frame: RouterFrame,
  shown: { readonly current: RouterModel },
) => {
  const page = part.keep('page', () => ({
    head: '',
    scroll: scrollKeeper(shown),
  }));
  if (!livePart(part)) return;
  part.once('scroll', page.scroll.listen);
  const model = shown.current;
  part.later(() => {
    const head = headOf(routes, model);
    if (head.key !== page.head) writeHead(head);
    page.head = head.key;
    page.scroll.settle(model, frame.navigating(model));
  });
};

/**
 * Joins Routes to Actors: per Route, its View, its Props from the Route, its error View and pending element.
 *
 * Every Route is named, and only those; `props` gives what its Actor declares.
 *
 * @example
 * Router.mount(routes, { view: ShellView, routes: { Home: { view: HomeView } } });
 */
export const mount = <
  R extends Routes<any>,
  const T extends LooseRoot<Parts, ChildrenIn<R>>,
>(
  routes: R,
  tree: T & StrictRoot<ChildrenIn<R>, T>,
): Routed<R, Exclude<NeedsIn<T>, Navigation>> => {
  const mounted = mountRoutes<Parts, RouteView>(
    routes,
    tree as unknown as Written<Parts>,
    defaultError,
    viewOf,
  );
  const { root } = mounted;
  const notFound = root.written.notFound ?? defaultNotFound;

  const drawRouter = (part: Part, router: LiveInstance<any>): Drawn => {
    const drawn = drawnOf(router as unknown as Held);
    const model = drawn.model as RouterModel;
    part.watch(
      router.subscribe,
      () => drawnOf(router as unknown as Held) !== drawn,
    );
    const { shown, frame } = part.keep('frame', () => {
      const shown = { current: model };
      const made = frameOf(mounted, drawn.send as never, shown);
      return { shown, frame: { ...made, notFound, router } };
    });
    shown.current = model;
    part.provide(FRAME, frame);
    followPage(part, routes, frame, shown);
    return guarded(
      root,
      (drawn.children as { readonly app: LiveInstance<any> }).app,
    );
  };

  const RouterView: RouteView & Pick<AnyView<AnyActor>, 'actor'> =
    Object.assign(
      (router: LiveInstance<any>) =>
        part('kabuki-router', drawRouter, [router], keyed(router)),
      { actor: mounted.router as unknown as AnyActor },
    );
  return Object.assign(RouterView, mounted.own) as never;
};
