import type { ActorType, AnyActor, Types } from '../../core/index.ts';
import type { ViewOf } from '../../react/index.ts';
import {
  named,
  back,
  backTo,
  forward,
  preload,
  push,
  reload,
  replace,
} from '../page/index.ts';
import type {
  AnyPageBuild,
  Moving,
  AnyRoute,
  Navigation,
} from '../page/index.ts';
import { routerActor } from './actor/index.ts';
import type {
  RouterInput,
  RouterMessage,
  RouterModel,
  Single,
} from './actor/index.ts';
import { define } from './define.ts';
import { Link, Retry } from './context.tsx';
import { routerView } from './view.tsx';
import type { RoutesLike } from './contract/index.ts';

/**
 * The router of an app: one Actor above the build of its root page, drawn with
 * the root page's View.
 *
 * It holds the history and hands the root page the current Route; every move is
 * one Message to it. A move whose data is not there yet waits up to its delay,
 * then lands. With no Adapter in the Layer it routes in memory; with one, it
 * writes each move to the URL and hears the URL.
 */
export const view = <Route extends AnyRoute, A extends AnyActor>(
  routes: RoutesLike<Route>,
  rootView: ViewOf<A>,
) => {
  const root = rootView.actor as unknown as AnyPageBuild;
  if (root.page !== routes.root)
    throw new Error(
      '[@kestack/kabuki/routing] the View handed to the Router does not draw a build of its root page',
    );
  named(root, 'App');
  const router = routerActor(routes, root);
  const { href, inside } = router.urls;
  const routerViewOf = routerView(
    routes,
    router,
    rootView as unknown as ViewOf<AnyActor>,
  );

  const startAt = (url?: string): RouterInput<Route> | undefined => {
    const at =
      url ??
      (typeof location === 'undefined'
        ? undefined
        : `${location.pathname}${location.search}`);
    if (at === undefined) return undefined;
    const within = inside(at);
    if (within === undefined) return undefined;
    return { route: routes.read(within).route };
  };

  type RouterActor = ActorType<
    'Router',
    RouterInput<Route> | undefined,
    void,
    RouterModel<Route>,
    Single,
    RouterMessage<Route>,
    { readonly Single: { readonly page: A } },
    Exclude<Types<A>['open'], Navigation | Moving>
  >;

  return Object.assign(routerViewOf, {
    startAt,
    href,
  }) as unknown as ViewOf<RouterActor> & {
    readonly startAt: typeof startAt;
    readonly href: typeof href;
  };
};

/**
 * The router: `define` reads an app's router down from its root page's
 * definition; `view` puts it above the root page's View, as `Start.app`
 * does; `Link` and `Retry` draw inside it; `push`, `replace`, `back`,
 * `forward`, `backTo`, `reload` and `preload` are Commands an Update
 * returns.
 */
export const Router = {
  define,
  view,
  Link,
  Retry,
  push,
  replace,
  back,
  forward,
  backTo,
  reload,
  preload,
};
