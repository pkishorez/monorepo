import {
  platform as here,
  type Platform,
} from '@kestack/web-platform/capabilities';
import { Context, Effect, Layer, Option, Queue, Stream } from 'effect';
import type {
  BackgroundSyncPlugin,
  EnqueueRequest,
  Job,
} from '../plugin/index.ts';
import { type SyncError, toSyncError } from './error.ts';
import { nativePlugin } from './bridge.ts';
import { type SyncSupport, supportOf } from './support.ts';

export { SyncError } from './error.ts';
export type { EnqueueRequest, Job, JobState, Method } from '../plugin/index.ts';

/**
 * A durable HTTP outbox. A job is sent at least once, with its id as the
 * `Idempotency-Key` header, and survives reloads, app kills and reboots.
 * 2xx is `sent`; network errors, 408, 429 and 5xx retry with backoff up to 10
 * attempts; any other status is `failed` at once.
 */
export class BackgroundSync extends Context.Service<
  BackgroundSync,
  {
    /** Whether jobs are sent after the app closes: `Background`, or `WhileOpen` and why not. */
    readonly support: Effect.Effect<SyncSupport>;
    readonly enqueue: (
      request: EnqueueRequest,
    ) => Effect.Effect<Job, SyncError>;
    readonly get: (id: string) => Effect.Effect<Option.Option<Job>>;
    readonly list: Effect.Effect<ReadonlyArray<Job>>;
    readonly remove: (id: string) => Effect.Effect<void>;
    /** Tries every pending job now. */
    readonly flush: Effect.Effect<void>;
    /** Every change to any job, from any context. */
    readonly changes: Stream.Stream<Job>;
  }
>()('@kestack/capability-background-sync') {
  /** Over the Capacitor plugin; the web implementation starts sending on load. */
  static readonly layer: Layer.Layer<BackgroundSync> = Layer.effect(
    this,
    Effect.suspend(() => make(nativePlugin())),
  );
}

/** The service over a raw plugin on `on`; the layer passes the platform's, tests pass a fake. */
export const make = (plugin: BackgroundSyncPlugin, on: Platform = here()) =>
  Effect.gen(function* () {
    const support = Effect.tryPromise(() => plugin.support()).pipe(
      Effect.map(({ background }) => background),
      Effect.orElseSucceed(() => false),
      Effect.map((background): SyncSupport => supportOf(background, on)),
    );
    // Loads the implementation now, so pending jobs start sending with the app.
    yield* support;
    return BackgroundSync.of({
      support,
      enqueue: (request) =>
        Effect.tryPromise({
          try: () => plugin.enqueue(request),
          catch: toSyncError,
        }),
      get: (id) =>
        Effect.promise(() => plugin.get({ id })).pipe(
          Effect.map(({ job }) => Option.fromNullishOr(job)),
        ),
      list: Effect.promise(() => plugin.list()).pipe(
        Effect.map(({ jobs }) => jobs),
      ),
      remove: (id) => Effect.promise(() => plugin.remove({ id })),
      flush: Effect.promise(() => plugin.flush()),
      changes: Stream.callback<Job>((queue) =>
        Effect.acquireRelease(
          Effect.promise(() =>
            plugin.addListener('change', (job) => {
              Queue.offerUnsafe(queue, job);
            }),
          ),
          (handle) => Effect.promise(() => handle.remove()),
        ),
      ),
    });
  });
