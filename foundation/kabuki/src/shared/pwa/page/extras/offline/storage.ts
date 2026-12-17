import { Context, Effect, Layer, Option } from 'effect';
import { lazyService } from '../../status/index.ts';

const storage = (): Option.Option<StorageManager> =>
  typeof navigator !== 'undefined' && navigator.storage !== undefined
    ? Option.some(navigator.storage)
    : Option.none();

const call = <K extends 'persisted' | 'persist' | 'estimate'>(
  method: K,
): Effect.Effect<Option.Option<Awaited<ReturnType<StorageManager[K]>>>> =>
  Effect.suspend(() =>
    Option.match(
      Option.filter(storage(), (s) => typeof s[method] === 'function'),
      {
        onNone: () => Effect.succeed(Option.none()),
        onSome: (s) =>
          Effect.tryPromise(
            () =>
              s[method]() as Promise<Awaited<ReturnType<StorageManager[K]>>>,
          ).pipe(Effect.map(Option.some), Effect.orElseSucceed(Option.none)),
      },
    ),
  );

/**
 * Persistent storage and usage.
 *
 * Every member is none where the Storage API is missing.
 */
export class StoragePersistence extends Context.Service<
  StoragePersistence,
  {
    readonly persisted: Effect.Effect<Option.Option<boolean>>;
    readonly persist: Effect.Effect<Option.Option<boolean>>;
    readonly estimate: Effect.Effect<
      Option.Option<{ readonly usage: number; readonly quota: number }>
    >;
  }
>()('@kestack/kabuki/pwa/StoragePersistence') {
  static readonly layer: Layer.Layer<StoragePersistence> = Layer.succeed(this, {
    persisted: call('persisted'),
    persist: call('persist'),
    estimate: call('estimate').pipe(
      Effect.map(
        Option.map((estimate) => ({
          usage: estimate.usage ?? 0,
          quota: estimate.quota ?? 0,
        })),
      ),
    ),
  });
}

export const storagePersistence = lazyService(
  StoragePersistence,
  StoragePersistence.layer,
);

const ask = <A>(
  effect: Effect.Effect<Option.Option<A>> | undefined,
): Promise<A | null> =>
  effect === undefined
    ? Promise.resolve(null)
    : Effect.runPromise(Effect.map(effect, Option.getOrNull));

export const storageActions = (
  service: StoragePersistence['Service'] | undefined,
) => ({
  persisted: () => ask(service?.persisted),
  persist: () => ask(service?.persist),
  estimate: () => ask(service?.estimate),
});
