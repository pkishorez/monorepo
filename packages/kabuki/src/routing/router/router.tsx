import type { Effect } from 'effect';
import type { ActorType, AnyActor, Types } from '../../core/actor/index.ts';
import type { Snapshot } from '../../core/snapshot/index.ts';
import type { ViewOf } from '../../react/view/index.ts';
import { named } from '../page/index.ts';
import type { AnyPageBuild, Moving } from '../page/index.ts';
import {
  back,
  backTo,
  forward,
  preload,
  push,
  reload,
  replace,
} from '../route/index.ts';
import type { AnyRoute, Navigation } from '../route/index.ts';
import { routerActor } from './actor/index.ts';
import type {
  RouterInput,
  RouterMessage,
  RouterModel,
  RoutesLike,
  Single,
} from './actor/index.ts';
import { KEY } from './adapter/index.ts';
import { define } from './define.ts';
import { keyOf, restores, scriptFor } from './scroll/index.ts';
import { fill, seed } from './served.ts';
import type { Served } from './served.ts';
import { Link, Retry, routerView } from './view/index.ts';

/**
 * The router of an app: one Actor, above the build of the app's root page,
 * drawn with the root page's View. It holds the history, as entries and
 * where it is in them, and hands the root page the current Route. Every
 * move is one Message to it: a link click, a Request on Navigation, the
 * Adapter's Back and Forward. A move to pages whose Loader has no answer in
 * the Query cache yet waits up to its delay while a Worker asks the cache
 * for it, so a quick answer, or one the cache kept, shows no loading
 * screen; after that the move lands and each new page shows it is loading
 * until its `data.loader` comes. It holds no data: each page reads its own.
 * It draws the app, catches plain clicks on links inside it, preloads for
 * links, and writes the Metadata. With no Adapter in the Layer it routes in
 * memory; with one, it writes each move to the URL with a Command, and
 * hears the URL with a Worker.
 */
export const view = <Route extends AnyRoute, A extends AnyActor>(
  routes: RoutesLike<Route>,
  rootView: ViewOf<A>,
) => {
  const { scroll: scrolling } = routes.options;
  const root = rootView.actor as unknown as AnyPageBuild;
  if (root.page !== routes.root)
    throw new Error(
      '[@kestack/kabuki/routing] the View handed to the Router does not draw a build of its root page',
    );
  named(root, 'App');
  const router = routerActor(routes, root);
  const { actor: built } = router;
  const { href, inside } = router.urls;
  const routerViewOf = routerView(
    routes,
    router,
    rootView as unknown as ViewOf<AnyActor>,
  );

  /**
   * The Router's Input at a URL: for `View.app`'s `input`, so an app on an
   * Adapter is drawn at the right page from the first frame, and for a
   * server, which draws a URL. With no URL, the browser's, if there is one.
   */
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

  /** A key the Router never gives: what a custom key gives back when it keeps the entry's own. */
  const ENTRY = '\u0000entry';
  /**
   * The script a server writes in a page at `route`, run before the app
   * hydrates, that puts its scroll back from the tab's session storage, as
   * TanStack Start's does; `null` where scroll restoration is off.
   */
  const restoreScroll = (route: Route): string | null => {
    if (!restores(scrolling, route)) return null;
    const key = keyOf(scrolling, {
      route,
      path: routes.path(route),
      key: ENTRY,
    });
    return scriptFor(KEY, key === ENTRY ? undefined : key);
  };

  /*
   * The Router's View, with what an app and Start read of it: `startAt`,
   * its Input at any URL, or at the browser's; `href`, a Route's URL;
   * `restoreScroll`, the script a server writes; `routes`, what Start
   * reads a URL and serves the Loaders with; `fill`, a Snapshot with each
   * page's `data.loader` set from what its Loader came to on a server; and
   * `seed`, the Query cache filled from those. It has no Input of its own,
   * so `View.app` starts it at its root, in memory: where the browser
   * happens to be is not the app's to read unless its Layer holds an
   * Adapter, and an app that gives one starts it there with
   * `input: () => view.startAt()`, as Start's client does.
   */
  return Object.assign(routerViewOf, {
    startAt,
    href,
    restoreScroll,
    routes,
    fill: (
      snapshot: Snapshot<any>,
      served: Readonly<Record<string, Served>>,
    ): Snapshot<any> => fill(built, routes, snapshot, served),
    seed: (snapshot: Snapshot<any>) => seed(routes, snapshot),
  }) as unknown as ViewOf<RouterActor> & {
    readonly startAt: typeof startAt;
    readonly href: typeof href;
    readonly restoreScroll: typeof restoreScroll;
    readonly routes: typeof routes;
    /** A Snapshot of this app with each page's `data.loader` set from what its Loader came to on a server. */
    readonly fill: (
      snapshot: Snapshot<any>,
      served: Readonly<Record<string, Served>>,
    ) => Snapshot<any>;
    /** Fills the Query cache, if the Layer has one, from each page's `data.loader` in a Snapshot. */
    readonly seed: (snapshot: Snapshot<any>) => Effect.Effect<void>;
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
