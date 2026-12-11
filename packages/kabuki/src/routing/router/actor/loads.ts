import type {
  AnyRoute,
  Value,
  AnyPageBuild,
  PageFailure,
} from '../../page/index.ts';
import { Effect, Option, Schema } from 'effect';
import { Command } from '../../../core/index.ts';
import { QueryCache } from '../../../query/index.ts';
import { lazyOf } from '../../../react/index.ts';
import { readsOn, redirectOf } from '../../page/index.ts';
import type { QueryResult } from '../../../query/index.ts';
import type { PendingMove, Send } from './shape.ts';
import type { RoutesLike } from '../contract/index.ts';

export const loadsOf = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  root: AnyPageBuild,
) => {
  const RouteSchema = routes.route;
  type Send = SendOf<Route>;
  const cache = Effect.serviceOption(QueryCache);
  const preloadViews = (route: Route) =>
    Effect.sync(() => {
      let build: AnyPageBuild | undefined = root;
      let value = route as unknown as Value | undefined;
      while (build && value) {
        build = (build.pages as Record<string, AnyPageBuild>)[value._tag];
        if (build)
          lazyOf(build)
            ?.preload()
            .catch(() => {});
        value = value['page'] as Value | undefined;
      }
    });

  const load = (pending: PendingMove<Route>, send: Send) =>
    Effect.gen(function* () {
      yield* preloadViews(pending.to);
      const found = yield* cache;
      const { id } = pending;
      if (Option.isNone(found)) return yield* send({ _tag: 'Loaded', id });
      const queries = found.value;
      if (pending.anew) yield* queries.forget;
      const reads = readsOn(routes, pending.to).filter((read) =>
        pending.wanted.includes(read.name),
      );
      yield* Effect.forEach(
        reads,
        ({ query, args }) =>
          Effect.flatMap(queries.result(query, args), (result) =>
            result._tag === 'Success' && !result.placeholder
              ? Effect.void
              : queries.prefetch(query, args),
          ),
        { concurrency: 'unbounded', discard: true },
      );
      for (const { query, args } of reads) {
        const to = redirectOf(
          (yield* queries.result(query, args)) as QueryResult<
            unknown,
            PageFailure,
            never
          >,
        );
        if (to)
          return yield* send(
            to.href === undefined
              ? { _tag: 'Redirected', id, route: to.route as Route }
              : { _tag: 'RedirectedAway', href: to.href, id },
          );
      }
      yield* send({ _tag: 'Loaded', id });
    });

  const args = Schema.Struct({ route: RouteSchema });

  const preload = Command.make('preload', {
    args,
    run: ({ route }) =>
      Effect.gen(function* () {
        yield* preloadViews(route as Route);
        const found = yield* cache;
        if (Option.isNone(found)) return;
        yield* Effect.forEach(
          readsOn(routes, route as Route),
          ({ query, args }) => found.value.prefetch(query, args),
          { concurrency: 'unbounded', discard: true },
        );
      }),
  });

  const reload = Command.make('reload the pages', {
    args,
    run: ({ route }) =>
      Effect.gen(function* () {
        const found = yield* cache;
        if (Option.isNone(found)) return;
        yield* Effect.forEach(
          readsOn(routes, route as Route),
          ({ query, args }) => found.value.reload(query, args),
          { concurrency: 'unbounded', discard: true },
        );
      }),
  });

  return { load, preload, reload };
};

export const forget = Command.make('forget the Query cache', {
  run: () =>
    Effect.flatMap(Effect.serviceOption(QueryCache), (found) =>
      Option.isSome(found) ? found.value.forget : Effect.void,
    ),
});

type SendOf<Route extends AnyRoute> = Send<Route>;

export type Loads<Route extends AnyRoute> = ReturnType<typeof loadsOf<Route>>;
