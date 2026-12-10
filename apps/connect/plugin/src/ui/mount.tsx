import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Layer } from 'effect';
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
  layer,
}: {
  readonly App: ViewOf<A>;
  readonly layer: Layer.Layer<any>;
}) {
  const [runtime, setRuntime] = useState<ReturnType<
    typeof Runtime.make<A>
  > | null>(null);
  useEffect(() => {
    const made = Runtime.make(App.actor as AnyActor, {
      layer,
    }) as ReturnType<typeof Runtime.make<A>>;
    setRuntime(made);
    return () => {
      setRuntime(null);
      void made.dispose();
    };
  }, [App, layer]);
  return runtime === null ? null : <Kabuki of={runtime} view={App} />;
}

type Own<A extends AnyActor> = Exclude<Needs<A>, Transport>;

type UiOptions<A extends AnyActor> = [Own<A>] extends [never]
  ? [options?: { readonly layer?: Layer.Layer<never> }]
  : [options: { readonly layer: Layer.Layer<Own<A>> }];

export const ui = <D extends AnyDefinition, A extends AnyActor>(
  definition: D,
  App: ViewOf<A>,
  ...[options]: UiOptions<A>
): PluginUi<D, A> => ({
  definition,
  App,
  mount: (element, given = {}) => {
    const root = createRoot(element);
    const layer = Layer.merge(
      given.transport ?? Transports.real,
      options?.layer ?? Layer.empty,
    );
    root.render(<Mounted App={App} layer={layer} />);
    return () => root.unmount();
  },
});
