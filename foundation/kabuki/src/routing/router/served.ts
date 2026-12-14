import { Effect, Option } from 'effect';
import type { AnyActor, Instance } from '../../core/index.ts';
import { Runtime } from '../../core/index.ts';
import type { Snapshot } from '../../core/index.ts';
import { QueryCache } from '../../query/index.ts';
import type { QueryResult } from '../../query/index.ts';
import { dataKeyOf, readsOn } from '../page/index.ts';
import type {
  PageFailure,
  PagesRoutes,
  AnyRoute,
  Outcome,
  Value,
} from '../page/index.ts';
import type { RouterModel } from './actor/index.ts';
import { KEY } from './actor/adapter/contract/index.ts';
import { keyOf, restores, scriptFor } from './scroll/index.ts';
import type { RoutesLike } from './contract/index.ts';

export const serving = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  view: { readonly actor: AnyActor },
) => ({
  routes,
  fill: (
    snapshot: Snapshot<any>,
    served: Readonly<Record<string, Served>>,
  ): Snapshot<any> => fill(view.actor, routes, snapshot, served),
  seed: (snapshot: Snapshot<any>): Effect.Effect<void> =>
    seed(routes, snapshot),
  restoreScroll: (route: Route) => restoreScroll(routes, route),
});

const ENTRY = '\u0000entry';

const restoreScroll = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  route: Route,
): string | null => {
  const { scroll } = routes.options;
  if (!restores(scroll, route)) return null;
  const key = keyOf(scroll, { route, path: routes.path(route), key: ENTRY });
  return scriptFor(KEY, key === ENTRY ? undefined : key);
};

export interface Served {
  readonly outcome: Outcome;
  readonly at: number;
}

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

const fill = <Route>(
  actor: AnyActor,
  routes: PagesRoutes<Route>,
  snapshot: Snapshot<any>,
  served: Readonly<Record<string, Served>>,
): Snapshot<any> => {
  const { route, pages } = pagesIn(snapshot);
  let runtime: Runtime | undefined;
  for (const { name, query, args } of readsOn(routes, route as Route)) {
    const answer = served[name];
    const instance = pages.get(name);
    const value = answer && resultOf(answer);
    if (!instance || value === undefined) continue;
    runtime ??= Runtime.make(actor, { snapshot, mode: 'snapshot' });
    runtime.apply({
      to: instance.path,
      data: { name: 'loader', key: dataKeyOf(query, args), value },
      from: { kind: 'data', instance: instance.path, name: 'loader' },
      at: snapshot.at,
    });
  }
  return runtime ? runtime.snapshot : snapshot;
};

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
