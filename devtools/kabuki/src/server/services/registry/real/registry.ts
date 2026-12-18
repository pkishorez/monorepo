import { Clock, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { Registry } from '../contract/index.ts';
import type { Registered } from '../contract/index.ts';

const KEPT_FOR = '1 minute';

export const unique = (asked: string, taken: ReadonlySet<string>): string => {
  if (!taken.has(asked)) return asked;
  let n = 2;
  while (taken.has(`${asked}-${n}`)) n++;
  return `${asked}-${n}`;
};

const make = Effect.gen(function* () {
  const live = yield* SubscriptionRef.make<ReadonlyArray<Registered>>([]);
  const watch = SubscriptionRef.changes(live);
  const scope = yield* Effect.scope;
  let ids = 0;
  const same = (session: Registered) => (one: Registered) =>
    one.id === session.id;
  const isHere = ({ leftAt }: Registered) => leftAt === null;
  return Registry.of({
    add: (asked) =>
      Effect.flatMap(Clock.currentTimeMillis, (connectedAt) =>
        SubscriptionRef.modify(live, (sessions) => {
          const here = sessions.filter(isHere);
          const session: Registered = {
            ...asked,
            id: ++ids,
            name: unique(asked.name, new Set(here.map((one) => one.name))),
            connectedAt,
            leftAt: null,
          };
          const others = sessions.filter(({ name }) => name !== session.name);
          return [session, [...others, session]];
        }),
      ),
    moved: (session, url) =>
      SubscriptionRef.update(live, (sessions) =>
        sessions.map((one) =>
          same(session)(one) && one.url !== url ? { ...one, url } : one,
        ),
      ),
    left: (session) =>
      Effect.gen(function* () {
        const leftAt = yield* Clock.currentTimeMillis;
        yield* SubscriptionRef.update(live, (sessions) =>
          sessions.map((one) =>
            same(session)(one) ? { ...one, leftAt } : one,
          ),
        );
        yield* SubscriptionRef.update(live, (sessions) =>
          sessions.filter((one) => !same(session)(one)),
        ).pipe(Effect.delay(KEPT_FOR), Effect.forkIn(scope));
      }),
    list: Effect.map(SubscriptionRef.get(live), (sessions) =>
      sessions.filter(isHere),
    ),
    find: (name) =>
      Effect.map(SubscriptionRef.get(live), (sessions) =>
        sessions.find((one) => one.name === name && isHere(one)),
      ),
    watch,
    gone: (session) =>
      watch.pipe(
        Stream.filter(
          (sessions) =>
            !sessions.some((one) => same(session)(one) && isHere(one)),
        ),
        Stream.runHead,
        Effect.asVoid,
      ),
  });
});

export const registryLayer: Layer.Layer<Registry> =
  Layer.effect(Registry)(make);
