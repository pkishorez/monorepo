import type { Held } from '../../../../shared/app/index.ts';
import {
  outsideMount,
  warnNoOutlet,
} from '../../../../shared/routing/mount/index.ts';
import type {
  ErrorProps,
  Frame,
  Mounted,
  RouterState,
  TreeParts,
} from '../../../../shared/routing/mount/index.ts';
import type {
  RouteNode,
  RouterModel,
} from '../../../../shared/routing/router/index.ts';
import type { Routes } from '../../../../shared/routing/route/index.ts';
import { Drawn, html, inSvg } from '../view/index.ts';
import type { Content, Html, Self, ViewOf } from '../view/index.ts';

type Layout<M> = (given: {
  h: Html<unknown>;
  match: M;
  outlet: Content;
}) => Content<unknown>;
export interface Parts extends TreeParts {
  readonly layout: Layout<this['Match']>;
  readonly error: (
    given: ErrorProps & { h: Html<unknown> },
  ) => Content<unknown>;
  readonly notFound: (given: {
    path: string;
    h: Html<unknown>;
  }) => Content<unknown>;
  readonly pending: Content<unknown>;
}

type Route = Mounted<Parts, ViewOf<any>>;
interface Here {
  route: Route;
  outlet: boolean;
}
export interface RouterFrame extends Frame {
  instance: Held;
  here: WeakMap<Held, Here>;
  notFound: Parts['notFound'];
}
export const routers = new WeakMap<Drawn, RouterFrame>();
export const routerOf = (owner: Drawn, what: string) => {
  for (let at: Drawn | undefined = owner; at; at = at.parent) {
    const found = routers.get(at);
    if (found) return found;
  }
  throw outsideMount(what);
};

export const state = <R = Routes<any>>(self: Self): RouterState<R> => {
  const frame = routerOf(self.place, 'Router.state');
  const router = frame.instance;
  const model = self.place.watch(router.subscribe, () => router.model);
  return frame.state(model as RouterModel);
};

export const routeSlot = (owner: Drawn, end: Comment, frame: RouterFrame) => {
  let current: Drawn | undefined;
  let held: Held | undefined;
  const fallback = owner.slot(end);
  const clear = () => {
    current?.remove();
    current = undefined;
    held = undefined;
  };
  const show = (route: Route, instance: Held) => {
    if (held === instance) return;
    clear();
    fallback.show(undefined);
    held = instance;
    const here = { route, outlet: false };
    frame.here.set(instance, here);
    const retry = () => {
      if (held !== instance) return;
      held = undefined;
      show(route, instance);
    };
    const failed = (error: unknown) => {
      current?.remove();
      current = undefined;
      fallback.show(route.error({ h: html, error, retry }));
    };
    try {
      current = new Drawn(
        instance,
        route.view,
        owner.events,
        owner.live,
        owner,
        failed,
        inSvg(end.parentElement, owner.svg),
      );
      current.insert(end);
      if (
        !here.outlet &&
        (instance.props as { route: RouteNode }).route.child !== null
      )
        warnNoOutlet(route);
    } catch (error) {
      failed(error);
    }
  };
  return {
    show,
    other: (content: Content) => {
      clear();
      fallback.show(content);
    },
    leave: () => {
      clear();
      fallback.leave();
    },
  };
};
