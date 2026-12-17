// oxlint-disable-next-line no-restricted-imports -- warning once that a View never drew its Outlet can only follow the drawing.
import { memo, Suspense, useEffect, useMemo, useRef } from 'react';
import type { AnyActor, LiveInstance } from '../../../core/index.ts';
import {
  frameOf,
  mountRoutes,
  warnNoOutlet,
} from '../../../shared/routing/mount/index.ts';
import type {
  ChildrenIn,
  Frame,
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
import { View } from '../view/index.ts';
import type { ViewOf } from '../view/index.ts';
import { useHead, useScroll } from './hooks.ts';
import {
  Boundary,
  DefaultError,
  DefaultNotFound,
  FrameContext,
  HereContext,
  ModelContext,
  Outlet,
} from './outlet.tsx';
import type { JoinedRoute, Parts, RouteView } from './outlet.tsx';

/** What `Router.mount` gives: the Router's View, to draw or make into an app, with its Routes. */
export type Routed<R, N = never> = ViewOf<RouterOf<N>> & MountedRoutes<R>;

const drawerOf = (route: JoinedRoute): RouteView => {
  const { view, layout } = route.written;
  if (view) return view as ViewOf<AnyActor>;
  const Layout = layout;
  return View.make(route.actor, ({ props }) =>
    Layout ? (
      <Layout match={route.match(props.route)}>
        <Outlet />
      </Layout>
    ) : (
      <Outlet />
    ),
  );
};

const viewOf = (route: JoinedRoute): RouteView => {
  const Draw = drawerOf(route);
  return memo(({ instance }: { readonly instance: LiveInstance<any> }) => {
    const drew = useRef(false);
    const here = useMemo(() => ({ instance, route, drew }), [instance]);
    const below = (instance.props as { route: RouteNode }).route.child !== null;
    useEffect(() => {
      if (below && !drew.current) warnNoOutlet(route);
    }, [below]);
    return (
      <HereContext value={here}>
        <Draw instance={instance} />
      </HereContext>
    );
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
    DefaultError,
    viewOf,
  );
  const { root } = mounted;
  const notFound = root.written.notFound ?? DefaultNotFound;

  const Drawn = ({
    model,
    send,
    app,
  }: {
    readonly model: RouterModel;
    readonly send: Parameters<typeof frameOf>[1];
    readonly app: LiveInstance<any>;
  }) => {
    const shown = useRef(model);
    shown.current = model;
    const frame = useMemo<Frame & { readonly notFound: typeof notFound }>(
      () => ({ ...frameOf(mounted, send, shown), notFound }),
      [send],
    );
    useHead(routes, model);
    useScroll(shown, frame.navigating(model));
    return (
      <FrameContext value={frame}>
        <ModelContext value={model}>
          <Boundary fallback={root.error}>
            <Suspense fallback={root.pending ?? null}>
              <root.view instance={app} />
            </Suspense>
          </Boundary>
        </ModelContext>
      </FrameContext>
    );
  };

  const RouterView = View.make(mounted.router, (self) => (
    <Drawn
      model={self.model as RouterModel}
      send={self.send as never}
      app={self.children.app as LiveInstance<any>}
    />
  ));
  return Object.assign(RouterView, mounted.own) as never;
};
