import type { AnyActor } from '../../../../core/index.ts';
import type { Held } from '../../../../shared/app/index.ts';
import {
  frameOf,
  headOf,
  mountRoutes,
  scrollKeeper,
  writeHead,
} from '../../../../shared/routing/mount/index.ts';
import type {
  ChildrenIn,
  Joined,
  LooseRoot,
  MountedRoutes,
  NeedsIn,
  RouterOf,
  StrictRoot,
  Written,
} from '../../../../shared/routing/mount/index.ts';
import type { Routes } from '../../../../shared/routing/route/index.ts';
import type {
  Navigation,
  RouteNode,
  RouterModel,
} from '../../../../shared/routing/router/index.ts';
import { Region, make, html } from '../view/index.ts';
import type { ViewOf } from '../view/index.ts';
import { routers, routeSlot } from './frame.ts';
import type { Parts, RouterFrame } from './frame.ts';
import { outlet, defaultError, defaultNotFound } from './outlet.ts';

export type Routed<R, N = never> = ViewOf<RouterOf<N>> & MountedRoutes<R>;

const viewOf = (route: Joined<Parts, ViewOf<any>>): ViewOf<any> => {
  const { view, layout } = route.written;
  if (view) return view as ViewOf<any>;
  return make(route.actor, (h) => {
    const below = outlet(h);
    if (!layout) return below;
    return new Region((owner, end) => {
      const slot = owner.slot(end);
      let previous: RouteNode | undefined;
      return {
        update() {
          const { route: node } = owner.self.props as { route: RouteNode };
          if (node === previous) return;
          slot.show(
            layout({
              h: html,
              match: route.match(node) as never,
              outlet: below,
            }),
          );
          previous = node;
        },
        leave: slot.leave,
      };
    });
  });
};
export const mount = <
  R extends Routes<any>,
  const T extends LooseRoot<Parts, ChildrenIn<R>>,
>(
  routes: R,
  tree: T & StrictRoot<ChildrenIn<R>, T>,
): Routed<R, Exclude<NeedsIn<T>, Navigation>> => {
  const mounted = mountRoutes<Parts, ViewOf<any>>(
    routes,
    tree as unknown as Written<Parts>,
    defaultError,
    viewOf,
  );
  const view = make(
    mounted.router as AnyActor,
    () =>
      new Region((owner, end) => {
        const shown = { current: owner.instance.model as RouterModel };
        const frame: RouterFrame = {
          ...frameOf(mounted, owner.self.send, shown),
          instance: owner.instance,
          here: new WeakMap(),
          notFound: mounted.root.written.notFound ?? defaultNotFound,
        };
        routers.set(owner, frame);
        const slot = routeSlot(owner, end, frame);
        const scroll = owner.live ? scrollKeeper(shown) : undefined;
        const stop = scroll?.listen();
        let key: string | undefined;
        return {
          update() {
            const model = owner.self.model as RouterModel;
            shown.current = model;
            slot.show(
              mounted.root,
              owner.self.children['app'] as unknown as Held,
            );
            if (scroll)
              owner.after(() => {
                if (shown.current !== model) return;
                const head = headOf(mounted.routes, model);
                if (key !== head.key) writeHead(head);
                key = head.key;
                scroll.settle(model, frame.navigating(model));
              });
          },
          leave() {
            stop?.();
            slot.leave();
            routers.delete(owner);
          },
        };
      }),
  );
  return Object.assign(view, mounted.own) as never;
};
