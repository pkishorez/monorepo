// oxlint-disable-next-line typescript/triple-slash-reference -- a package reading this source does not include virtual.d.ts, which declares the module
/// <reference path="../build/vite/virtual.d.ts" />
import { Effect, Option } from 'effect';
import info from 'virtual:kabuki/pwa/build';
import {
  type Command,
  commandReply,
  isFormerCacheName,
  isRuntimeCacheName,
  matchCommand,
  runtimeCacheName,
  type WorkerBuildInfo,
  type WorkerConfig,
} from '../build/index.ts';
import {
  attempt,
  cachePages,
  deleteCaches,
  deleteOtherPrecaches,
  downloadedAt,
  dropPages,
  GlobalScope,
  installPrecache,
  KeepAlive,
  keptPages,
  openCache,
  recheckKept,
  type ServiceWorkerGlobal,
  type WorkerEvent,
  type WorkerMessageEvent,
} from './precache/index.ts';
import { isBehind, rememberReset, resetWhenBehind } from './reset/index.ts';
import { isStaticData, makeFetchRouter } from './requests/index.ts';

declare const self: ServiceWorkerGlobal;

/**
 * A part of the worker an app adds, such as Background Fetch or Background
 * Sync.
 *
 * Its module's default export, when named in `pwa({ plugins })`.
 */
export interface WorkerPlugin {
  /** Shown in errors. */
  readonly name: string;
  /** Called once, synchronously, while the worker starts: add event listeners on `global`, the worker's `self`, here. */
  start(global: ServiceWorkerGlobal): void;
}

export interface WorkerOptions {
  /** Started in order, after the PWA's own listeners. */
  readonly plugins?: ReadonlyArray<WorkerPlugin>;
}

const onInstall = (
  build: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    if (yield* isBehind(build.config.reset))
      return yield* attempt(() => scope.skipWaiting());
    const firstInstall = !scope.hasActiveWorker();
    yield* installPrecache(build);
    if (!firstInstall) return;
    yield* rememberReset(build.config.reset);
    yield* attempt(() => scope.skipWaiting());
  });

const keptRuntimeCaches = (config: WorkerConfig): ReadonlySet<string> =>
  new Set(config.strategies.map((rule) => runtimeCacheName(rule.cacheName)));

const dropStaticData = (name: string) =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const cache = yield* openCache(name);
    const keys = yield* attempt(() => cache.keys());
    yield* Effect.forEach(
      keys.filter((key) => isStaticData(new URL(key.url), scope.origin)),
      (key) => attempt(() => cache.delete(key)),
      { discard: true },
    );
  });

const onActivate = (
  build: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope | KeepAlive> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    if (yield* isBehind(build.config.reset)) {
      yield* attempt(() => scope.claimClients());
      return yield* attempt(() => scope.reopenPages());
    }
    const kept = keptRuntimeCaches(build.config);
    if (!scope.hasNewerWorker()) yield* deleteOtherPrecaches(build.buildId);
    yield* deleteCaches((name) => isRuntimeCacheName(name) && !kept.has(name));
    yield* deleteCaches(isFormerCacheName);
    yield* Effect.forEach(
      (yield* attempt(() => scope.caches.keys())).filter((name) =>
        kept.has(name),
      ),
      dropStaticData,
      { discard: true },
    );
    yield* attempt(() => scope.claimClients());
    (yield* KeepAlive)(yield* Effect.forkDetach(recheckKept));
  });

const answer = (command: Command, build: WorkerBuildInfo) => {
  switch (command.type) {
    case 'SKIP_WAITING':
      return Effect.flatMap(GlobalScope, (scope) =>
        attempt(() => scope.skipWaiting()),
      ).pipe(Effect.as(commandReply.done()));
    case 'kabuki:pages:cache':
      return Effect.map(cachePages(command.paths), ({ cached, failed }) =>
        commandReply.cached(cached, failed),
      );
    case 'kabuki:pages:drop':
      return Effect.as(dropPages(command.paths), commandReply.done());
    case 'kabuki:pages:list':
      return Effect.map(keptPages, commandReply.kept);
    case 'kabuki:version':
      return Effect.map(downloadedAt(build.buildId), (at) =>
        commandReply.version({
          buildId: build.buildId,
          builtAt: build.builtAt,
          downloadedAt: at,
          files: build.precache.map(({ url, bytes }) => ({ url, bytes })),
        }),
      );
  }
};

const serveCommand = (
  command: Command,
  build: WorkerBuildInfo,
  event: WorkerMessageEvent,
): Effect.Effect<void, never, GlobalScope> =>
  Effect.gen(function* () {
    const port = event.ports[0];
    if (port === undefined) return;
    const reply = yield* answer(command, build).pipe(
      Effect.catch((error: Error) =>
        Effect.succeed(commandReply.failed(error.message)),
      ),
    );
    port.postMessage(reply);
  });

const startPlugin = (plugin: WorkerPlugin, global: ServiceWorkerGlobal) => {
  try {
    plugin.start(global);
  } catch (error) {
    console.error(
      `kabuki/pwa: worker plugin "${plugin.name}" failed to start`,
      error,
    );
  }
};

export const startServiceWorker = (
  global: ServiceWorkerGlobal,
  build: WorkerBuildInfo,
  options: WorkerOptions = {},
): void => {
  const scope = GlobalScope.fromGlobal(global);
  const run = <A>(
    effect: Effect.Effect<A, Error, GlobalScope | KeepAlive>,
    event: WorkerEvent,
  ): Promise<A> =>
    Effect.runPromise(
      effect.pipe(
        Effect.provideService(GlobalScope, scope),
        Effect.provideService(KeepAlive, KeepAlive.forEvent(event)),
      ),
    );
  const route = makeFetchRouter(build, scope.origin);

  global.addEventListener('install', (event) => {
    event.waitUntil(run(onInstall(build), event));
  });

  global.addEventListener('activate', (event) => {
    event.waitUntil(run(onActivate(build), event));
  });

  global.addEventListener('fetch', (event) => {
    const handler = route(event.request);
    if (Option.isNone(handler)) return;
    event.respondWith(
      run(
        (event.request.mode === 'navigate'
          ? resetWhenBehind(build.config.reset, handler.value)
          : handler.value
        ).pipe(Effect.catch(() => Effect.succeed(Response.error()))),
        event,
      ),
    );
  });

  global.addEventListener('message', (event) => {
    const request = matchCommand(event.data);
    if (Option.isSome(request)) {
      event.waitUntil(run(serveCommand(request.value, build, event), event));
    }
  });

  for (const plugin of options.plugins ?? []) startPlugin(plugin, global);
};

/**
 * Starts the service worker.
 *
 * Call once, synchronously, at the top of the worker entry: install, activate,
 * fetch and message listeners are added during this call, then each plugin
 * starts.
 */
export const runServiceWorker = (options: WorkerOptions = {}): void =>
  startServiceWorker(self, info, options);
