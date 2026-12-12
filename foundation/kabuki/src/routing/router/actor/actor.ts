import { Effect, Layer, Stream } from 'effect';
import type { AnyActor } from '../../../core/index.ts';
import { Moving, Navigation } from '../../page/index.ts';
import type { AnyPageBuild, AnyRoute, Value } from '../../page/index.ts';
import { loadsOf } from './loads.ts';
import { movesOf } from './moves.ts';
import { shapeOf } from './shape.ts';
import type { RouterInput, RouterModel, Send } from './shape.ts';
import { updatesOf } from './updates.ts';
import { urlsOf } from './urls.ts';
import { workersOf } from './workers.ts';
import type { RoutesLike } from '../contract/index.ts';

export const routerActor = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  root: AnyPageBuild,
) => {
  const urls = urlsOf(routes);
  const loads = loadsOf(routes, root);
  const moves = movesOf(routes, urls, loads);
  type Model = RouterModel<Route>;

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
          pageProps(moves.shown(model) as unknown as Value, model.renew),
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

const pageProps = (route: Value, renew: number) => {
  const found = route._tag !== 'NotFound';
  return {
    params: {},
    query: {},
    route: {
      name: '',
      ...(found ? { page: route } : {}),
      params: {},
      notFound: found ? null : String(route['path']),
      ...(renew > 0 ? { renew } : {}),
    },
  };
};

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
