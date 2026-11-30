import { Effect, Layer, Stream } from 'effect';
import type { ActorType, AnyActor, Types } from '../../core/actor/index.ts';
import type { ViewOf } from '../../react/view/index.ts';
import { Moving, Navigation } from '../capabilities/index.ts';
import {
  back,
  backTo,
  forward,
  preload,
  push,
  reload,
  replace,
} from '../capabilities/navigation/index.ts';
import type { AnyRoute } from '../capabilities/index.ts';
import type { AnyPageBuild } from '../page/index.ts';
import type { Value } from '../route/index.ts';
import type { Snapshot } from '../../core/snapshot/index.ts';
import { KEY } from './adapter/index.ts';
import { Link, Retry } from './context.tsx';
import { loadsOf } from './loads.ts';
import { define } from './define.ts';
import { definitionOf } from './model.ts';
import type {
  RouterInput,
  RouterMessage,
  RouterModel,
  RoutesLike,
  Send,
  Single,
} from './model.ts';
import { movesOf } from './moves.ts';
import { keyOf, restores, scriptFor } from './scroll/index.ts';
import { fill, seed } from './served.ts';
import type { Served } from './served.ts';
import { updatesOf } from './updates.ts';
import { urlsOf } from './urls.ts';
import { viewOf } from './view.tsx';
import { workersOf } from './workers.ts';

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
  // Named for devtools and errors, as every page is after its key.
  if (root.name === 'Page') {
    (root as { name: string }).name = 'App';
    (root.definition as { name: string }).name = 'App';
  }
  const urls = urlsOf(routes);
  const loads = loadsOf(routes, root);
  const moves = movesOf(routes, urls, loads);
  const { href, inside } = urls;
  const { shown } = moves;
  type Model = RouterModel<Route>;

  const built = (
    definitionOf(routes) as unknown as {
      readonly build: (behavior: object) => AnyActor;
    }
  ).build({
    init: (from: RouterInput<Route> | undefined) => ({
      model: moves.firstModel(from),
    }),
    children: {
      page: {
        actor: root,
        props: ({ model }: { readonly model: Model }) => {
          const route = shown(model) as unknown as Value;
          const found = route._tag !== 'NotFound';
          return {
            params: {},
            query: {},
            route: {
              name: '',
              ...(found ? { page: route } : {}),
              params: {},
              notFound: found ? null : String(route['path']),
              ...(model.renew > 0 ? { renew: model.renew } : {}),
            },
          };
        },
      },
    },
    provides: {
      capabilities: [Navigation, Moving],
      layer: (self: {
        readonly send: Send<Route>;
        readonly changes: Stream.Stream<{ readonly model: Model }>;
      }) =>
        Layer.merge(
          Layer.succeed(Moving, {
            delay: routes.options.delay,
            minimum: routes.options.minimum,
          }),
          Layer.succeed(Navigation, {
            push: (to, options) =>
              self.send({
                _tag: 'Pushed',
                route: to as Route,
                ...options,
              }),
            replace: (to, options) =>
              self.send({
                _tag: 'Replaced',
                route: to as Route,
                ...options,
              }),
            back: self.send({ _tag: 'Went', by: -1 }),
            forward: self.send({ _tag: 'Went', by: 1 }),
            backTo: (to) =>
              self.send({ _tag: 'WentBackTo', route: to as Route }),
            reload: (options) =>
              options?.anew === true && options.hold === true
                ? Effect.gen(function* () {
                    yield* self.send({ _tag: 'Reloaded', ...options });
                    // Sent while the Mailbox is still busy, the Message waits
                    // its turn: past a yield, the Model is what it made.
                    yield* Effect.yieldNow;
                    yield* Stream.runHead(
                      Stream.filter(
                        self.changes,
                        ({ model }) => model.pending?.hold !== true,
                      ),
                    );
                  })
                : self.send({ _tag: 'Reloaded', ...options }),
            preload: (to) =>
              self.send({ _tag: 'Preloading', route: to as Route }),
          }),
        ),
    },
    on: updatesOf(urls, moves, loads),
    workers: workersOf(routes, urls, moves, loads),
  });

  const routerView = viewOf(
    built,
    rootView as unknown as ViewOf<AnyActor>,
    routes,
    urls,
    moves,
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
  return Object.assign(routerView, {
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
