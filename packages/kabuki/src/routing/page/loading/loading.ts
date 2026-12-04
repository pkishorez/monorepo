import { Cause, Clock, Context, Deferred, Effect, Layer, Stream } from 'effect';
import { loadOf } from '../../route/index.ts';
import type {
  AnyLoad,
  AnyLoader,
  LoadError,
  Outcome,
  PlaceSchema,
  RedirectError,
  RequiredToLoad,
} from '../../route/index.ts';

/** A place to load: its dotted name and what its Loader is handed, every path param down to it and its own query. */
export interface Wanted {
  readonly name: string;
  readonly params: Readonly<Record<string, unknown>>;
}

/** What loading one place came to, as `Loading` answers it, with how long its load took. */
export type Answer = Outcome & {
  /** How long, in milliseconds, from asking for it to its answer. */
  readonly took?: number;
};

/**
 * The Capability a page's Query asks, if the Layer has it, to load the data
 * of places: many at once, each answered on its own, never failing. In a
 * browser under Start it is the Loader RPC's client; on a server, at the
 * build, in a test, a memory one that runs the Loaders in place. With none,
 * a page's Query never answers, and the page stays `initial`.
 */
export class Loading extends Context.Service<
  Loading,
  {
    /** Loads each place, and answers each by its dotted name. */
    readonly load: (
      places: ReadonlyArray<Wanted>,
    ) => Effect.Effect<Readonly<Record<string, Answer>>>;
    /**
     * Loads the places at once, and answers each by its dotted name as it
     * comes, so a quick place never waits on a slow one.
     */
    readonly each?: (
      places: ReadonlyArray<Wanted>,
    ) => Stream.Stream<readonly [string, Answer]>;
  }
>()('@kestack/kabuki/routing/Loading') {
  /** A `Loading` that runs the Loaders in place: for tests, stories, a server, and an app with no server. */
  static get memory() {
    return memory;
  }
}

/** A Loader's Redirect as an outcome: to its Route or its URL, and permanent only if it said so. */
const redirectOf = (error: RedirectError): Outcome => ({
  _tag: 'Redirect',
  ...(error.href === undefined ? { route: error.route } : { href: error.href }),
  ...(error.permanent ? { permanent: true } : {}),
});

/** A Loader's run as what it came to: its data, not found, a Redirect, or what broke. */
export const outcomeOf = <R>(
  run: Effect.Effect<unknown, LoadError, R>,
): Effect.Effect<Outcome, never, R> =>
  run.pipe(
    Effect.map((data): Outcome => ({ _tag: 'Loaded', data })),
    Effect.catch((error): Effect.Effect<Outcome> =>
      Effect.succeed(
        error._tag === 'NotFound' ? { _tag: 'NotFound' } : redirectOf(error),
      ),
    ),
    Effect.catchCause((cause) => Effect.succeed<Outcome>(brokenOf(cause))),
  );

const brokenOf = (cause: Cause.Cause<unknown>): Outcome => {
  const error = Cause.squash(cause);
  return {
    _tag: 'Broken',
    reason: error instanceof Error ? error.message : String(error),
  };
};

/** What `memory` needs of a Routes tree: every place, with its Render Mode. */
export interface RoutesWithPlaces {
  readonly every: ReadonlyArray<PlaceSchema>;
}

type ServicesOf<L> = {
  [K in keyof L & string]-?: RequiredToLoad<L[K]>;
}[keyof L & string];

/**
 * A `Loading` that runs the Loaders in place, as `router.loaders` types them:
 * for tests, stories, a server, and an app with no server. A dynamic or
 * client place's Loader is handed `request()`, a plain GET of
 * `http://memory/` by default.
 */
export const memory = <L extends Readonly<Record<string, AnyLoader>>>(
  routes: RoutesWithPlaces,
  loaders: L,
  options?: { readonly request?: () => Request },
): Layer.Layer<Loading, never, ServicesOf<L>> =>
  Layer.effect(
    Loading,
    Effect.gen(function* () {
      const services = yield* Effect.context<ServicesOf<L>>();
      const modes = new Map(routes.every.map((place) => [place.name, place]));
      const request = options?.request ?? (() => new Request('http://memory/'));
      const each = (places: ReadonlyArray<Wanted>) =>
        Stream.fromIterable(places).pipe(
          Stream.mapEffect(
            (place) => {
              const loader = loadOf(loaders[place.name]);
              const run = Effect.suspend(() =>
                !loader
                  ? Effect.die(
                      new Error(
                        `[@kestack/kabuki/routing] no Loader for ${place.name}`,
                      ),
                    )
                  : modes.get(place.name)?.render === 'static'
                    ? (loader as (params: unknown) => ReturnType<AnyLoad>)(
                        place.params,
                      )
                    : loader(place.params as never, request()),
              );
              return Effect.gen(function* () {
                const began = yield* Clock.currentTimeMillis;
                const outcome = yield* outcomeOf(
                  run as Effect.Effect<unknown, LoadError, unknown>,
                );
                const took = (yield* Clock.currentTimeMillis) - began;
                return [place.name, { ...outcome, took } as Answer] as const;
              });
            },
            { concurrency: 'unbounded', unordered: true },
          ),
          Stream.provideContext(services as Context.Context<unknown>),
        ) as Stream.Stream<readonly [string, Answer]>;
      return {
        each,
        load: (places) =>
          Stream.runCollect(each(places)).pipe(
            Effect.map((answers) => Object.fromEntries(answers)),
          ),
      };
    }),
  );

/*
 * Asking for one place, batched: the places asked for of one `Loading` in
 * the same moment, as the pages a move brings, go in one ask of it, so many
 * pages loading at once are one request, each answered as it comes. The ask
 * runs on its own: a page that stops waiting does not stop it.
 */

type Ask = {
  readonly place: Wanted;
  readonly answer: Deferred.Deferred<Answer>;
};
type Service = typeof Loading.Service;

const batches = new WeakMap<Service, Array<Ask>>();

/** Asks of one batch, split so no ask names a place twice: answers come back by name. */
const rounds = (
  asks: ReadonlyArray<Ask>,
): ReadonlyArray<ReadonlyArray<Ask>> => {
  const out: Array<Array<Ask>> = [];
  for (const ask of asks) {
    const round = out.find((each) =>
      each.every((other) => other.place.name !== ask.place.name),
    );
    if (round) round.push(ask);
    else out.push([ask]);
  }
  return out;
};

/** One round of asks, each settled as it comes if the `Loading` can say so, and any left unanswered broken. */
const askAll = (loading: Service, asks: ReadonlyArray<Ask>) => {
  const left = new Map(asks.map((each) => [each.place.name, each]));
  const settle = (name: string, answer: Answer) => {
    const found = left.get(name);
    if (!found) return Effect.void;
    left.delete(name);
    return Deferred.succeed(found.answer, answer);
  };
  const places = asks.map(({ place }) => place);
  const answered = loading.each
    ? Stream.runForEach(loading.each(places), ([name, answer]) =>
        settle(name, answer),
      )
    : Effect.flatMap(loading.load(places), (answers) =>
        Effect.forEach(
          Object.entries(answers),
          ([name, answer]) => settle(name, answer),
          { discard: true },
        ),
      );
  const rest = (reason: (name: string) => string) =>
    Effect.forEach(
      [...left.keys()],
      (name) => settle(name, { _tag: 'Broken', reason: reason(name) }),
      { discard: true },
    );
  return answered.pipe(
    Effect.andThen(rest((name) => `no answer for ${name}`)),
    Effect.catchCause((cause) => {
      const broken = brokenOf(cause);
      return rest(() => (broken._tag === 'Broken' ? broken.reason : ''));
    }),
  );
};

/** The next macrotask: every fiber started in this moment has asked by then. */
const later = Effect.promise(
  () => new Promise<void>((done) => setTimeout(done, 0)),
);

/** Asks `loading` for one place, with every other place asked for in the same moment. */
export const askOne = (
  loading: Service,
  place: Wanted,
): Effect.Effect<Answer> =>
  Effect.suspend(() => {
    const answer = Deferred.makeUnsafe<Answer>();
    const batch = batches.get(loading);
    if (batch) batch.push({ place, answer });
    else {
      batches.set(loading, [{ place, answer }]);
      Effect.runFork(
        Effect.andThen(
          later,
          Effect.suspend(() => {
            const taken = batches.get(loading) ?? [];
            batches.delete(loading);
            return Effect.forEach(
              rounds(taken),
              (round) => askAll(loading, round),
              { concurrency: 'unbounded', discard: true },
            );
          }),
        ),
      );
    }
    return Deferred.await(answer);
  });
