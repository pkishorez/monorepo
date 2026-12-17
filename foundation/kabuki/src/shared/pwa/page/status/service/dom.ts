import {
  Context,
  Effect,
  Fiber,
  type Layer,
  ManagedRuntime,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';

export const listen = (
  target: EventTarget,
  type: string,
  listener: (event: Event) => void,
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.sync(() => target.addEventListener(type, listener)),
    () => Effect.sync(() => target.removeEventListener(type, listener)),
  );

export const isBrowser = (): boolean =>
  typeof window !== 'undefined' && typeof document !== 'undefined';

export const followRef = <A>(
  ref: SubscriptionRef.SubscriptionRef<A>,
  heard: () => void,
): (() => void) => {
  const fiber = Effect.runFork(
    Stream.runForEach(SubscriptionRef.changes(ref), () => Effect.sync(heard)),
  );
  return () => void Effect.runFork(Fiber.interrupt(fiber));
};

export interface LazyService<S> {
  readonly now: () => S | undefined;
  readonly start: (built: (service: S) => void) => () => void;
}

export const lazyService = <I, S>(
  key: Context.Key<I, S>,
  layer: Layer.Layer<I>,
): LazyService<S> => {
  let service: S | undefined;
  let building: Promise<S> | undefined;
  const build = () =>
    (building ??= ManagedRuntime.make(layer)
      .context()
      .then((context) => (service = Context.get(context, key))));
  return {
    now: () => service,
    start: (built) => {
      let wanted = true;
      build().then(
        (service) => {
          if (wanted) built(service);
        },
        (error: unknown) =>
          console.error('kabuki/pwa: extra failed to start', error),
      );
      return () => {
        wanted = false;
      };
    },
  };
};
