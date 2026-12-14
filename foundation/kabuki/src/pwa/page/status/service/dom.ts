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
// oxlint-disable-next-line no-restricted-imports -- an extra's service is built after mount, never while drawing on a server, and only an effect runs then.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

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

export const useSubscriptionRef = <A>(
  ref: SubscriptionRef.SubscriptionRef<A> | undefined,
  fallback: A,
): A => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (ref === undefined) return () => {};
      const fiber = Effect.runFork(
        Stream.runForEach(SubscriptionRef.changes(ref), () =>
          Effect.sync(onChange),
        ),
      );
      return () => void Effect.runFork(Fiber.interrupt(fiber));
    },
    [ref],
  );
  return useSyncExternalStore(
    subscribe,
    () => (ref === undefined ? fallback : SubscriptionRef.getUnsafe(ref)),
    () => fallback,
  );
};

export const lazyService = <I, S>(
  key: Context.Key<I, S>,
  layer: Layer.Layer<I>,
): (() => S | undefined) => {
  let service: S | undefined;
  let building: Promise<S> | undefined;
  const build = () =>
    (building ??= ManagedRuntime.make(layer)
      .context()
      .then((context) => (service = Context.get(context, key))));

  return () => {
    const [value, setValue] = useState(service);
    useEffect(() => {
      if (value !== undefined) return;
      let mounted = true;
      build().then(
        (built) => mounted && setValue(built),
        (error: unknown) =>
          console.error('kabuki/pwa: extra failed to start', error),
      );
      return () => {
        mounted = false;
      };
    }, [value]);
    return value;
  };
};
