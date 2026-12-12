import { Context, ManagedRuntime } from 'effect';
import type { Layer } from 'effect';
import { useEffect, useState } from 'react';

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
          console.error('web-platform/pwa: extra failed to start', error),
      );
      return () => {
        mounted = false;
      };
    }, [value]);
    return value;
  };
};
