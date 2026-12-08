import { Effect, Option } from 'effect';
import info from 'virtual:web-platform/pwa/build';
import type { WorkerBuildInfo } from '../contract/config/index.js';
import { matchCommand } from '../contract/commands/index.js';
import { makeFetchRouter } from './requests/index.js';
import {
  GlobalScope,
  KeepAlive,
  type ServiceWorkerGlobal,
} from './global-scope/index.js';
import { onActivate, onInstall, serveCommand } from './lifecycle/index.js';

declare const self: ServiceWorkerGlobalScope;

/**
 * A part of the worker an app adds, such as Background Fetch or Background
 * Sync. Its module's default export, when named in `pwa({ plugins })`.
 */
export interface WorkerPlugin {
  /** Shown in errors. */
  readonly name: string;
  /** Called once, synchronously, while the worker starts: add event listeners on `global` here. */
  readonly start: (global: ServiceWorkerGlobalScope) => void;
}

export interface WorkerOptions {
  /** Started in order, after the PWA's own listeners. */
  readonly plugins?: ReadonlyArray<WorkerPlugin>;
}

/**
 * Starts the service worker. Call once, synchronously, at the top of the
 * worker entry: install, activate, fetch and message listeners are added
 * during this call, then each plugin starts.
 */
export const runServiceWorker = (options: WorkerOptions = {}): void =>
  startServiceWorker(self, info, options);

/** `runServiceWorker` over an explicit global scope and build; tests use fakes. */
export const startServiceWorker = (
  global: ServiceWorkerGlobal,
  build: WorkerBuildInfo,
  options: WorkerOptions = {},
): void => {
  const scope = GlobalScope.fromGlobal(global);
  const run = <A>(
    effect: Effect.Effect<A, Error, GlobalScope | KeepAlive>,
    event: ExtendableEvent,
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
        handler.value.pipe(
          Effect.catch(() => Effect.succeed(Response.error())),
        ),
        event,
      ),
    );
  });

  global.addEventListener('message', (event) => {
    const request = matchCommand(event.data);
    if (Option.isSome(request)) {
      event.waitUntil(run(serveCommand(request.value, event), event));
    }
  });

  for (const plugin of options.plugins ?? []) startPlugin(plugin, global);
};

/** One plugin that throws is logged; the PWA and the other plugins keep working. */
const startPlugin = (plugin: WorkerPlugin, global: ServiceWorkerGlobal) => {
  try {
    // The real global in a worker; a test's fake has only what the PWA uses.
    plugin.start(global as ServiceWorkerGlobalScope);
  } catch (error) {
    console.error(
      `web-platform/pwa: worker plugin "${plugin.name}" failed to start`,
      error,
    );
  }
};
