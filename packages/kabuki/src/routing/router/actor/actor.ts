import { Effect, Layer, Stream } from 'effect';
import type { AnyActor } from '../../../core/actor/index.ts';
import { Moving } from '../../page/index.ts';
import type { AnyPageBuild } from '../../page/index.ts';
import { Navigation } from '../../route/index.ts';
import type { AnyRoute, Value } from '../../route/index.ts';
import { loadsOf } from './loads.ts';
import { movesOf } from './moves.ts';
import { shapeOf } from './shape.ts';
import type { RouterInput, RouterModel, RoutesLike, Send } from './shape.ts';
import { updatesOf } from './updates.ts';
import { urlsOf } from './urls.ts';
import { workersOf } from './workers.ts';

/*
 * The Router as an Actor: its Shape, made from the Routes, and its Build.
 *
 * 1. Shape     its Model, its Messages and its Input, checked by Schemas
 *              made from the Routes; see `shape.ts`.
 * 2. Children  one, `page`: the build of the root page, handed the Route
 *              shown as its Props, and the Route below when the root page
 *              keeps the page below.
 * 3. Provides  Navigation, each function one Message to the Router, and
 *              Moving, its delay, which a page's `data.loader` reads.
 * 4. Rules     `on`, what each Message does, `updates.ts`, worked out by the
 *              pure moves of `moves.ts`; and `workers`, the held move's load
 *              and wait, a Redirect behind a page on screen, and the URL heard
 *              through the Adapter, `workers.ts`.
 *
 * What the URLs and the moves are is handed back too: the Router's View
 * draws with them.
 */
export const routerActor = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  root: AnyPageBuild,
) => {
  const urls = urlsOf(routes);
  const loads = loadsOf(routes, root);
  const moves = movesOf(routes, urls, loads);
  type Model = RouterModel<Route>;

  // The Router's Schemas are made from the Routes at run time, so its
  // Shape's `build` is typed loosely: the Updates and Workers are typed by
  // `Route` instead.
  const shape = shapeOf(routes) as unknown as {
    readonly build: (behavior: object) => AnyActor;
  };

  const actor = shape.build({
    init: (from: RouterInput<Route> | undefined) => ({
      model: moves.firstModel(from),
    }),
    children: {
      page: {
        actor: root,
        props: ({ model }: { readonly model: Model }) =>
          pageProps(
            moves.shown(model) as unknown as Value,
            model.renew,
            moves.below(model) as unknown as Value | undefined,
          ),
      },
    },
    provides: {
      capabilities: [Navigation, Moving],
      layer: (self: {
        readonly send: Send<Route>;
        readonly changes: Stream.Stream<{ readonly model: Model }>;
      }) =>
        Layer.merge(
          Layer.succeed(Moving, { delay: routes.options.delay }),
          Layer.succeed(Navigation, navigation(self)),
        ),
    },
    on: updatesOf(urls, moves, loads),
    workers: workersOf(routes, urls, moves, loads),
  });

  return { actor, urls, moves };
};

/** The root page's Props: the Route shown, as the page above any page hands it on, and the one below, if it keeps it. */
const pageProps = (route: Value, renew: number, below?: Value) => {
  const found = route._tag !== 'NotFound';
  return {
    params: {},
    query: {},
    route: {
      name: '',
      ...(found ? { page: route } : {}),
      ...(below && below._tag !== 'NotFound' ? { below } : {}),
      params: {},
      notFound: found ? null : String(route['path']),
      ...(renew > 0 ? { renew } : {}),
    },
  };
};

/** Navigation, as the Router Provides it: each function one Message to the Router. */
const navigation = <Route extends AnyRoute>(self: {
  readonly send: Send<Route>;
  readonly changes: Stream.Stream<{ readonly model: RouterModel<Route> }>;
}): typeof Navigation.Service => ({
  push: (to, options) =>
    self.send({ _tag: 'Pushed', route: to as Route, ...options }),
  replace: (to, options) =>
    self.send({ _tag: 'Replaced', route: to as Route, ...options }),
  back: self.send({ _tag: 'Went', by: -1 }),
  forward: self.send({ _tag: 'Went', by: 1 }),
  backTo: (to) => self.send({ _tag: 'WentBackTo', route: to as Route }),
  reload: (options) =>
    options?.anew === true && options.hold === true
      ? Effect.gen(function* () {
          yield* self.send({ _tag: 'Reloaded', ...options });
          // Sent while the Mailbox is still busy, the Message waits its
          // turn: past a yield, the Model is what it made.
          yield* Effect.yieldNow;
          yield* Stream.runHead(
            Stream.filter(
              self.changes,
              ({ model }) => model.pending?.hold !== true,
            ),
          );
        })
      : self.send({ _tag: 'Reloaded', ...options }),
  preload: (to) => self.send({ _tag: 'Preloading', route: to as Route }),
});
