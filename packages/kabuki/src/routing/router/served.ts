import { Effect, Option } from 'effect';
import type { AnyActor } from '../../core/actor/index.ts';
import { Snapshot } from '../../core/snapshot/index.ts';
import type { Instance } from '../../core/snapshot/index.ts';
import { QueryCache } from '../../query/index.ts';
import type { QueryResult } from '../../query/index.ts';
import { dataKeyOf, readsOn } from '../page/index.ts';
import type { PageFailure, PagesRoutes } from '../page/index.ts';
import type { AnyRoute, Outcome, Value } from '../route/index.ts';
import type { RouterModel, RoutesLike } from './actor/index.ts';
import { KEY } from './adapter/index.ts';
import { keyOf, restores, scriptFor } from './scroll/index.ts';

/*
 * What a server needs of the Router, and nothing an app reads: `serving`
 * hands Start the Routes, and a page a server drew both ways: each page's
 * `data.loader` set in the Snapshot from what its Loader came to, so the
 * page is drawn with it; and the Query cache filled from those entries in
 * the browser, before the first read starts, so hydrating fetches nothing.
 * Beside them, the script that puts a page's scroll back before it hydrates.
 */

/**
 * What Start serves the Router's app with: its Routes, `fill`, `seed` and
 * `restoreScroll`, for the Router's View `view`, as `Router.view` made it.
 */
export const serving = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  view: { readonly actor: AnyActor },
) => ({
  routes,
  /** A Snapshot of this app with each page's `data.loader` set from what its Loader came to on a server. */
  fill: (
    snapshot: Snapshot<any>,
    served: Readonly<Record<string, Served>>,
  ): Snapshot<any> => fill(view.actor, routes, snapshot, served),
  /** Fills the Query cache, if the Layer has one, from each page's `data.loader` in a Snapshot. */
  seed: (snapshot: Snapshot<any>): Effect.Effect<void> =>
    seed(routes, snapshot),
  restoreScroll: (route: Route) => restoreScroll(routes, route),
});

export type Serving = ReturnType<typeof serving>;

/** A key the Router never gives: what a custom key gives back when it keeps the entry's own. */
const ENTRY = '\u0000entry';

/**
 * The script a server writes in a page at `route`, run before the app
 * hydrates, that puts its scroll back from the tab's session storage, as
 * TanStack Start's does; `null` where scroll restoration is off.
 */
const restoreScroll = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  route: Route,
): string | null => {
  const { scroll } = routes.options;
  if (!restores(scroll, route)) return null;
  const key = keyOf(scroll, { route, path: routes.path(route), key: ENTRY });
  return scriptFor(KEY, key === ENTRY ? undefined : key);
};

/** What a page's Loader came to on the server, and when it arrived, in milliseconds since the epoch. */
export interface Served {
  readonly outcome: Outcome;
  readonly at: number;
}

/** What a page's `data.loader` is set to from what its Loader came to; a Redirect sets nothing. */
const resultOf = ({
  outcome,
  at,
}: Served): QueryResult<unknown, PageFailure, never> | undefined => {
  const failed = (reason: string, notFound: boolean) => ({
    _tag: 'Failure' as const,
    error: { reason, notFound },
    value: null,
    fetching: false,
    failures: 1,
  });
  switch (outcome._tag) {
    case 'Loaded':
      return {
        _tag: 'Success',
        value: outcome.data,
        fetching: false,
        placeholder: false,
        stale: false,
        at,
      };
    case 'NotFound':
      return failed('Not found', true);
    case 'Broken':
      return failed(outcome.reason, false);
    case 'Redirect':
      return undefined;
  }
};

/** The Instance of each page on the Route the Router draws, by dotted name. */
const pagesIn = (snapshot: Snapshot<any>) => {
  const router = snapshot.root as Instance;
  const model = router.model as RouterModel<unknown>;
  const route = (model.holding ?? model.entries[model.at]!.route) as Value;
  const out = new Map<string, Instance>();
  let at = router.children['page'] as Instance | undefined;
  let value: Value | undefined = route;
  let name = '';
  while (at && value) {
    const child = at.children[value._tag];
    if (!child || Array.isArray(child)) break;
    at = child as Instance;
    name = name ? `${name}.${value._tag}` : value._tag;
    out.set(name, at);
    value = value['page'] as Value | undefined;
  }
  return { route, pages: out };
};

/**
 * The Snapshot with each page's `data.loader` set from what its Loader came
 * to on the server, keyed as its own read keys it, so it is `ready` when
 * first drawn. A page whose Loader is not among `served` is left `initial`.
 */
const fill = <Route>(
  actor: AnyActor,
  routes: PagesRoutes<Route>,
  snapshot: Snapshot<any>,
  served: Readonly<Record<string, Served>>,
): Snapshot<any> => {
  const { route, pages } = pagesIn(snapshot);
  let out = snapshot;
  for (const { name, query, args } of readsOn(routes, route as Route)) {
    const answer = served[name];
    const instance = pages.get(name);
    const value = answer && resultOf(answer);
    if (!instance || value === undefined) continue;
    out = Snapshot.next(actor, out, {
      to: instance.address,
      data: { name: 'loader', key: dataKeyOf(query, args), value },
      from: { kind: 'data', instance: instance.address, name: 'loader' },
      at: out.at,
    }).snapshot;
  }
  return out;
};

/**
 * Fills the Query cache, if the Layer has one, with what each page's
 * `data.loader` holds in the Snapshot: its answer, arrived when it says, or
 * its failure, not found or broken. What the browser does before the first
 * read starts: the reads that start as it hydrates take each as it is,
 * fresh or stale, so hydrating fetches nothing.
 */
const seed = <Route>(
  routes: PagesRoutes<Route>,
  snapshot: Snapshot<any>,
): Effect.Effect<void> =>
  Effect.gen(function* () {
    const found = yield* Effect.serviceOption(QueryCache);
    if (Option.isNone(found)) return;
    const { route, pages } = pagesIn(snapshot);
    for (const { name, query, args } of readsOn(routes, route as Route)) {
      const kept = pages.get(name)?.data?.['loader'];
      const value = kept?.value as QueryResult<unknown, unknown> | undefined;
      if (kept?.key !== dataKeyOf(query, args) || value === undefined) continue;
      if (value._tag === 'Success' && !value.placeholder)
        yield* found.value.seed(query, args, {
          _tag: 'Success',
          value: value.value,
          at: value.at,
        });
      if (value._tag === 'Failure')
        yield* found.value.seed(query, args, {
          _tag: 'Failure',
          error: value.error,
        });
    }
  });
