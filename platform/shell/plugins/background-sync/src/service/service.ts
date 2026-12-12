import { platform as here, type Platform } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option, Queue, Stream } from 'effect';
import type {
  BackgroundSyncPlugin,
  EnqueueRequest,
  Job,
} from '../contract/index.ts';
import { type SyncError, toSyncError } from './error.ts';
import { nativePlugin } from './bridge.ts';
import { type SyncSupport, supportOf } from './support.ts';

export { SyncError } from './error.ts';
export type {
  EnqueueRequest,
  Job,
  JobState,
  Method,
} from '../contract/index.ts';

export class BackgroundSync extends Context.Service<
  BackgroundSync,
  {
    readonly support: Effect.Effect<SyncSupport>;
    readonly enqueue: (
      request: EnqueueRequest,
    ) => Effect.Effect<Job, SyncError>;
    readonly get: (id: string) => Effect.Effect<Option.Option<Job>>;
    readonly list: Effect.Effect<ReadonlyArray<Job>>;
    readonly remove: (id: string) => Effect.Effect<void>;
    readonly flush: Effect.Effect<void>;
    readonly changes: Stream.Stream<Job>;
  }
>()('@kestack/plugin-background-sync') {
  static readonly layer: Layer.Layer<BackgroundSync> = Layer.effect(
    this,
    Effect.suspend(() => make(nativePlugin())),
  );
}

export const make = (plugin: BackgroundSyncPlugin, on: Platform = here()) =>
  Effect.gen(function* () {
    const support = Effect.tryPromise(() => plugin.support()).pipe(
      Effect.map(({ background }) => background),
      Effect.orElseSucceed(() => false),
      Effect.map((background): SyncSupport => supportOf(background, on)),
    );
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
