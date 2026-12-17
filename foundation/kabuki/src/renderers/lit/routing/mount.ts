import { directive } from 'lit-html/directive.js';
import type { AnyActor } from '../../../core/index.ts';
import type { Held } from '../../../shared/app/index.ts';
import {
  frameOf,
  headOf,
  mountRoutes,
  scrollKeeper,
  writeHead,
} from '../../../shared/routing/mount/index.ts';
import type {
  ChildrenIn,
  LooseRoot,
  MountedRoutes,
  MountedTree,
  NeedsIn,
  RouterOf,
  ScrollKeeper,
  StrictRoot,
  Written,
} from '../../../shared/routing/mount/index.ts';
import type { Routes } from '../../../shared/routing/route/index.ts';
import type {
  Navigation,
  RouteNode,
  RouterModel,
} from '../../../shared/routing/router/index.ts';
import { Placed, View, apps, nearest } from '../view/index.ts';
import type { Follow, Self, ViewOf } from '../view/index.ts';
import { checkOutlet, drawRoute, routers } from './frame.ts';
import type { DrawnRouter, JoinedRoute, Parts, RouteView } from './frame.ts';
import { defaultError, defaultNotFound, outlet } from './outlet.ts';

/** What `Router.mount` gives: the Router's View, to draw or make into an app, with its Routes. */
export type Routed<R, N = never> = ViewOf<RouterOf<N>> & MountedRoutes<R>;

type MountedApp = MountedTree<Parts, RouteView>;

const viewOf = (route: JoinedRoute): RouteView => {
  const { view, layout } = route.written;
  if (view) return view as unknown as RouteView;
  return View.make(route.actor, (self) => {
    const below = outlet(self);
    if (!layout) return below;
    const { route: node } = self.props as { readonly route: RouteNode };
    return layout({
      self,
      match: route.match(node) as never,
      outlet: below,
    });
  }) as unknown as RouteView;
};

const drawnRouter = (
  mounted: MountedApp,
  instance: Held,
  send: Parameters<typeof frameOf>[1],
): DrawnRouter => {
  const was = routers.get(instance);
  if (was) return was;
  const shown = { current: instance.model as RouterModel };
  const made = {
    ...frameOf(mounted, send, shown),
    instance,
    shown,
    notFound: mounted.root.written.notFound ?? defaultNotFound,
  };
  routers.set(instance, made);
  return made;
};

class RouterDirective extends Placed {
  protected at: Held | undefined;
  #scroll: ScrollKeeper | undefined;
  #closing: Follow | undefined;
  #head: string | undefined;

  render(
    mounted: MountedApp,
    self: Self,
    model: RouterModel,
    send: Parameters<typeof frameOf>[1],
    app: Held,
  ): unknown {
    const { instance } = self.place;
    this.at = instance;
    const router = drawnRouter(mounted, instance, send);
    router.shown.current = model;
    if (nearest(apps, instance)?.live ?? true) {
      const scroll = (this.#scroll ??= scrollKeeper(router.shown));
      this.follow((this.#closing ??= () => scroll.listen()));
      this.after(() => {
        const head = headOf(mounted.routes, model);
        if (head.key !== this.#head) writeHead(head);
        this.#head = head.key;
        scroll.settle(model, router.navigating(model));
      });
    }
    this.after(() => checkOutlet(app));
    return drawRoute(self, mounted.root, app);
  }
}

const drawRouter = directive(RouterDirective);

/**
 * Joins Routes to Actors: per Route, its View, its Props from the Route, its error View and pending element.
 *
 * Every Route is named, and only those; `props` gives what its Actor declares.
 * A `layout`, an `error` and a `notFound` are functions giving a template,
 * each handed a `self` for its Links.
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
  const RouterView = View.make(mounted.router as AnyActor, (self) =>
    drawRouter(
      mounted,
      self,
      self.model as RouterModel,
      self.send as never,
      self.children['app'] as unknown as Held,
    ),
  );
  return Object.assign(RouterView, mounted.own) as never;
};
