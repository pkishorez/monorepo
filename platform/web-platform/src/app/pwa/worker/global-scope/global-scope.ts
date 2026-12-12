import { Context, Effect, Fiber } from 'effect';

export type ServiceWorkerGlobal = Pick<
  ServiceWorkerGlobalScope,
  | 'addEventListener'
  | 'caches'
  | 'clients'
  | 'fetch'
  | 'location'
  | 'registration'
  | 'skipWaiting'
>;

interface GlobalScopeService {
  readonly origin: string;
  readonly caches: CacheStorage;
  readonly fetch: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Promise<Response>;
  readonly skipWaiting: () => Promise<void>;
  readonly claimClients: () => Promise<void>;
  readonly hasActiveWorker: () => boolean;
  readonly hasNewerWorker: () => boolean;
}

export class GlobalScope extends Context.Service<
  GlobalScope,
  GlobalScopeService
>()('@kestack/web-platform/pwa/worker/GlobalScope') {
  static fromGlobal(global: ServiceWorkerGlobal): GlobalScopeService {
    return {
      origin: global.location.origin,
      caches: global.caches,
      fetch: (input, init) => global.fetch(input, init),
      skipWaiting: () => global.skipWaiting(),
      claimClients: () => global.clients.claim(),
      hasActiveWorker: () => global.registration.active !== null,
      hasNewerWorker: () =>
        global.registration.installing !== null ||
        global.registration.waiting !== null,
    };
  }
}

export class KeepAlive extends Context.Service<
  KeepAlive,
  (fiber: Fiber.Fiber<unknown, unknown>) => void
>()('@kestack/web-platform/pwa/worker/KeepAlive') {
  static forEvent(
    event: ExtendableEvent,
  ): (fiber: Fiber.Fiber<unknown, unknown>) => void {
    return (fiber) =>
      event.waitUntil(Effect.runPromise(Fiber.join(fiber).pipe(Effect.ignore)));
  }
}

const toError = (cause: unknown): Error =>
  cause instanceof Error ? cause : new Error(String(cause));

export const attempt = <A>(
  evaluate: () => PromiseLike<A>,
): Effect.Effect<A, Error> =>
  Effect.tryPromise({ try: evaluate, catch: toError });

export const openCache = (
  name: string,
): Effect.Effect<Cache, Error, GlobalScope> =>
  Effect.flatMap(GlobalScope, (scope) =>
    attempt(() => scope.caches.open(name)),
  );

export const fetchNetwork = (
  input: Request | string,
  init?: RequestInit,
): Effect.Effect<Response, Error, GlobalScope> =>
  Effect.flatMap(GlobalScope, (scope) =>
    attempt(() => scope.fetch(input, init)),
  );

export const deleteCaches = (
  predicate: (name: string) => boolean,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const names = yield* attempt(() => scope.caches.keys());
    yield* Effect.forEach(
      names.filter(predicate),
      (name) => attempt(() => scope.caches.delete(name)),
      { discard: true, concurrency: 'unbounded' },
    );
  });
