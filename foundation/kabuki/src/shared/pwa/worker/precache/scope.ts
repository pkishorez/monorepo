import { Context, Effect, Fiber } from 'effect';

/** An event a Service Worker may keep alive until its work is done. */
export interface WorkerEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

/** A request the Service Worker may answer. */
export interface WorkerFetchEvent extends WorkerEvent {
  readonly request: Request;
  respondWith(response: Response | Promise<Response>): void;
}

/** A message a page posted to the Service Worker. */
export interface WorkerMessageEvent extends WorkerEvent {
  readonly data: unknown;
  readonly ports: ReadonlyArray<MessagePort>;
}

interface WorkerEvents {
  readonly install: WorkerEvent;
  readonly activate: WorkerEvent;
  readonly fetch: WorkerFetchEvent;
  readonly message: WorkerMessageEvent;
}

/**
 * What the PWA reads of the Service Worker's global scope: written here, so
 * Kabuki needs no WebWorker lib, and the real `ServiceWorkerGlobalScope` fits it.
 */
export interface ServiceWorkerGlobal {
  readonly location: { readonly origin: string };
  readonly caches: CacheStorage;
  readonly clients: {
    claim(): Promise<void>;
    matchAll(options: {
      readonly includeUncontrolled: boolean;
      readonly type: 'window';
    }): Promise<
      ReadonlyArray<{
        readonly url: string;
        postMessage(message: unknown): void;
        navigate(url: string): Promise<unknown>;
      }>
    >;
  };
  readonly registration: {
    readonly scope?: string;
    readonly active: unknown;
    readonly installing: unknown;
    readonly waiting: unknown;
  };
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  skipWaiting(): Promise<void>;
  addEventListener<K extends keyof WorkerEvents>(
    type: K,
    listener: (event: WorkerEvents[K]) => void,
  ): void;
  addEventListener(type: string, listener: (event: WorkerEvent) => void): void;
}

interface GlobalScopeService {
  readonly origin: string;
  readonly scope: string;
  readonly caches: CacheStorage;
  readonly fetch: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Promise<Response>;
  readonly skipWaiting: () => Promise<void>;
  readonly claimClients: () => Promise<void>;
  readonly tellPages: (message: unknown) => Promise<void>;
  readonly reopenPages: () => Promise<void>;
  readonly hasActiveWorker: () => boolean;
  readonly hasNewerWorker: () => boolean;
}

export class GlobalScope extends Context.Service<
  GlobalScope,
  GlobalScopeService
>()('@kestack/kabuki/pwa/worker/GlobalScope') {
  static fromGlobal(global: ServiceWorkerGlobal): GlobalScopeService {
    const pages = () =>
      global.clients.matchAll({ includeUncontrolled: true, type: 'window' });
    return {
      origin: global.location.origin,
      scope: global.registration.scope ?? `${global.location.origin}/`,
      caches: global.caches,
      fetch: (input, init) => global.fetch(input, init),
      skipWaiting: () => global.skipWaiting(),
      claimClients: () => global.clients.claim(),
      tellPages: async (message) => {
        for (const page of await pages()) page.postMessage(message);
      },
      reopenPages: async () => {
        for (const page of await pages())
          page.navigate(page.url.split('#')[0] ?? page.url).catch(() => {});
      },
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
>()('@kestack/kabuki/pwa/worker/KeepAlive') {
  static forEvent(
    event: WorkerEvent,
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
