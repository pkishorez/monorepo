import type { AnyRoute, PageFailure, PageRead } from '../../page/index.ts';
import { Effect, Option, Queue, Stream } from 'effect';
import { QueryCache } from '../../../query/index.ts';
import type { QueryResult } from '../../../query/index.ts';
import { dataKeyOf, readsOn, redirectOf } from '../../page/index.ts';
import { Adapter } from './adapter/contract/index.ts';
import type { Loads } from './loads.ts';
import type { RouterModel, Send } from './shape.ts';
import type { Moves } from './moves.ts';
import type { Urls } from './urls.ts';
import type { RoutesLike } from '../contract/index.ts';

export const workersOf = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  { inside, shows }: Urls<Route>,
  { current, shown, urlOf }: Moves<Route>,
  { load }: Loads<Route>,
) => {
  const { delay } = routes.options;
  type Model = RouterModel<Route>;
  type Send = SendOf<Route>;
  const runOf = (read: PageRead) =>
    `${read.name}|${dataKeyOf(read.query, read.args)}`;
  const workers = {
    load: {
      each: ({ model }: { readonly model: Model }) =>
        model.pending ? [String(model.pending.id)] : [],
      run: (self: {
        readonly send: Send;
        readonly get: Effect.Effect<{ readonly model: Model }>;
      }) =>
        Effect.gen(function* () {
          const { pending } = (yield* self.get).model;
          if (pending) yield* load(pending, self.send);
        }),
    },
    wait: {
      each: ({ model }: { readonly model: Model }) =>
        model.pending && !model.pending.hold ? [String(model.pending.id)] : [],
      run: (self: {
        readonly send: Send;
        readonly get: Effect.Effect<{ readonly model: Model }>;
        readonly now: Effect.Effect<number>;
      }) =>
        Effect.gen(function* () {
          const { pending } = (yield* self.get).model;
          if (!pending) return;
          const now = yield* self.now;
          yield* Effect.sleep(Math.max(0, pending.since + delay - now));
          yield* self.send({ _tag: 'Waited', id: pending.id });
        }),
    },
    redirect: {
      each: ({ model }: { readonly model: Model }) =>
        readsOn(routes, shown(model)).map(runOf),
      run: (
        self: {
          readonly send: Send;
          readonly get: Effect.Effect<{ readonly model: Model }>;
        },
        run: string,
      ) =>
        Effect.gen(function* () {
          const found = yield* Effect.serviceOption(QueryCache);
          if (Option.isNone(found)) return;
          const { model } = yield* self.get;
          const read = readsOn(routes, shown(model)).find(
            (each) => runOf(each) === run,
          );
          if (!read) return;
          yield* Effect.scoped(
            found.value.follow(
              read.query,
              read.args,
              (result) => {
                const to = redirectOf(
                  result as QueryResult<unknown, PageFailure, never>,
                );
                if (!to) return Effect.void;
                return self.send(
                  to.href === undefined
                    ? { _tag: 'Redirected', route: to.route as Route }
                    : { _tag: 'RedirectedAway', href: to.href },
                );
              },
              { dedupe: delay },
            ),
          );
        }),
    },
    url: {
      run: (self: {
        readonly send: Send;
        readonly get: Effect.Effect<{ readonly model: Model }>;
      }) =>
        Effect.gen(function* () {
          const found = yield* Effect.serviceOption(Adapter);
          if (Option.isNone(found)) return;
          const at = found.value;
          let carried = (yield* self.get).model.attached;
          if (!carried)
            yield* self.send({
              _tag: 'Attached',
              session: Math.random().toString(36).slice(2, 10),
            });
          const changes = Stream.callback<null>((queue) =>
            Effect.acquireRelease(
              Effect.sync(() => {
                Queue.offerUnsafe(queue, null);
                return at.listen(() => void Queue.offerUnsafe(queue, null));
              }),
              (stop) => Effect.sync(stop),
            ),
          );
          yield* Stream.runForEach(changes, () =>
            Effect.gen(function* () {
              const first = carried;
              carried = false;
              const url = inside(at.url());
              if (url === undefined) return;
              const { model } = yield* self.get;
              const entry = current(model);
              const target = model.pending?.to;
              if (at.key() === entry.key && shows(url, entry.route)) return;
              if (target && url === routes.path(target)) return;
              if (first) {
                const kept = model.entries.findIndex(
                  (one) => one.key === at.key(),
                );
                if (kept >= 0 && kept !== model.at) at.go(model.at - kept);
                else at.replace(urlOf(entry), entry.key);
                return;
              }
              yield* self.send({
                _tag: 'Arrived',
                route: routes.read(url).route,
                key: at.key(),
                url,
                hash: at.hash?.() ?? '',
              });
            }),
          );
        }),
    },
  };
  return workers;
};

type SendOf<Route extends AnyRoute> = Send<Route>;
