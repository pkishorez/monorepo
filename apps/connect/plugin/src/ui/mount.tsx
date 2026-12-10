import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import type { ViewOf } from '@kestack/kabuki/react/types';
import type { AnyActor, Needs } from '@kestack/kabuki/types';
import type { AnyDefinition } from '../shared/index.js';
import { Transport, Transports } from './transport.js';

export interface PluginUi<D extends AnyDefinition, A extends AnyActor> {
  readonly definition: D;
  readonly App: ViewOf<A>;
  readonly mount: (
    root: HTMLElement,
    options?: { readonly transport?: Layer.Layer<Transport> },
  ) => () => void;
}

function Mounted<A extends AnyActor>({
  App,
  transport,
}: {
  readonly App: ViewOf<A>;
  readonly transport: Layer.Layer<Transport>;
}) {
  const [runtime, setRuntime] = useState<ReturnType<
    typeof Runtime.make<A>
  > | null>(null);
  useEffect(() => {
    const made = Runtime.make(App.actor as AnyActor, {
      layer: transport,
    }) as ReturnType<typeof Runtime.make<A>>;
    setRuntime(made);
    return () => {
      setRuntime(null);
      void made.dispose();
    };
  }, [App, transport]);
  return runtime === null ? null : <Kabuki of={runtime} view={App} />;
}

export const ui = <D extends AnyDefinition, A extends AnyActor>(
  definition: D,
  App: [Exclude<Needs<A>, Transport>] extends [never] ? ViewOf<A> : never,
): PluginUi<D, A> => ({
  definition,
  App,
  mount: (element, options = {}) => {
    const root = createRoot(element);
    root.render(
      <Mounted App={App} transport={options.transport ?? Transports.real} />,
    );
    return () => root.unmount();
  },
});
