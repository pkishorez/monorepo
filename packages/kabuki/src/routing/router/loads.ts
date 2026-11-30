import type { AnyRoute } from '../capabilities/index.ts';
import { Effect, Option, Schema } from 'effect';
import { Command } from '../../core/actor/index.ts';
import { QueryCache } from '../../query/index.ts';
import { lazyOf } from '../../react/view/draw/index.ts';
import { redirectOf } from '../page/index.ts';
import type { AnyPageBuild, PageFailure } from '../page/index.ts';
import type { QueryResult } from '../../query/index.ts';
import type { Value } from '../route/index.ts';
import type { PendingMove, RoutesLike, Send } from './model.ts';
import { readsOn } from './pages.ts';

/*
 * What the Router asks of the Query cache, if the Layer has one: the pages
 * a pending move brings, and those a preload warms, each beside the code of
 * the lazy Views it will draw; the pages on screen again, for a reload; and
 * all of it cleared, for a reload anew.
 */
export const loadsOf = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  root: AnyPageBuild,
) => {
  const RouteSchema = routes.route;
  type Send = SendOf<Route>;
  const cache = Effect.serviceOption(QueryCache);
  /**
   * Starts loading the code of the lazy View of every page on `route`, so it
   * loads beside the page's data rather than after it. Code that fails to
   * load is loaded again when it is drawn.
   */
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

  /**
   * Asks the Query cache for the pages the pending move wants: a page with
   * an answer, fresh or stale, needs nothing more, its own read loads a
   * stale one behind it; one with none is prefetched, and waited for. With
   * no cache, it lands without. The code of the lazy Views it will draw
   * starts loading at the same time, so it is not a second wait after the
   * data. A Redirect, the outermost first, moves on instead.
   */
  const load = (pending: PendingMove<Route>, send: Send) =>
    Effect.gen(function* () {
      yield* preloadViews(pending.to);
      const found = yield* cache;
      const { id } = pending;
      if (Option.isNone(found)) return yield* send({ _tag: 'Loaded', id });
      const queries = found.value;
      // Data loaded anew is never a copy, nor joins a load asked before.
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

  /** Prefetches the pages' Queries, and the code of the lazy Views, for a Route the app may move to. */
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

  /** Loads the Query of every page on the Route shown again, fresh or not. */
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

/**
 * Forgets every answer in the Query cache, if the Layer has one, while what
 * is shown stays until its new answer lands: what a reload anew does when no
 * page on screen has a Loader. Not the cache's `clear`, which shows `Pending`.
 */
export const forget = Command.make('forget the Query cache', {
  run: () =>
    Effect.flatMap(Effect.serviceOption(QueryCache), (found) =>
      Option.isSome(found) ? found.value.forget : Effect.void,
    ),
});

type SendOf<Route extends AnyRoute> = Send<Route>;

export type Loads<Route extends AnyRoute> = ReturnType<typeof loadsOf<Route>>;
