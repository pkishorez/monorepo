import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Exit, Fiber, Layer, Scope, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import type { ViewOf } from '@kestack/kabuki/react/types';
import type { AnyActor, Needs } from '@kestack/kabuki/types';
import type { AnyDefinition } from '../shared/index.js';
import { type AnyReplica, type KitGives, kitLayer } from './store/kit.js';
import { tidyWith } from './store/tree/tidy.js';
import { type Device, deviceHere } from './store/tree/tree.js';
import { Transport, Transports } from './transport.js';

export interface PluginUi<D extends AnyDefinition, A extends AnyActor> {
  readonly definition: D;
  readonly App: ViewOf<A>;
  readonly mount: (
    root: HTMLElement,
    options?: { readonly transport?: Layer.Layer<Transport> },
  ) => () => void;
  readonly tidy: (plan: unknown) => Promise<void>;
}

const WAIT = 3_000;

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

function NotOpenedYet() {
  return (
    <p className="p-4 text-caption text-muted-foreground">
      Open this page once online, and it keeps a copy for offline.
    </p>
  );
}

const follow = (device: Device, set: (account: string) => void) =>
  Effect.gen(function* () {
    let current = yield* device.lastAccount;
    if (current !== null) set(current);
    const transport = yield* Transport;
    yield* Stream.runForEach(transport.session, ({ account }) =>
      account === current
        ? Effect.void
        : Effect.andThen(
            device.remember(account),
            Effect.sync(() => {
              current = account;
              set(account);
            }),
          ),
    );
  });

function Accounts<A extends AnyActor>({
  App,
  device,
  transport,
  replicas,
  own,
}: {
  readonly App: ViewOf<A>;
  readonly device: Device;
  readonly transport: Layer.Layer<Transport>;
  readonly replicas: ReadonlyArray<AnyReplica>;
  readonly own: Layer.Layer<any>;
}) {
  const [given, setGiven] = useState<Context.Context<Transport> | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const scope = Effect.runSync(Scope.make());
    const fiber = Effect.runFork(
      Effect.gen(function* () {
        const context = yield* Layer.buildWithScope(transport, scope);
        setGiven(context);
        yield* follow(device, setAccount).pipe(Effect.provide(context));
      }),
    );
    const timer = setTimeout(() => setWaited(true), WAIT);
    return () => {
      clearTimeout(timer);
      Effect.runFork(
        Effect.andThen(Fiber.interrupt(fiber), Scope.close(scope, Exit.void)),
      );
    };
  }, [device, transport]);
  const layer = useMemo(
    () =>
      given === null || account === null
        ? null
        : own.pipe(
            Layer.provideMerge(kitLayer({ account, replicas, device })),
            Layer.provideMerge(Layer.succeedContext(given)),
          ),
    [given, account, replicas, device, own],
  );
  if (layer === null || account === null)
    return waited ? <NotOpenedYet /> : null;
  return <Mounted key={account} App={App} layer={layer} />;
}

type Own<A extends AnyActor, Rs extends ReadonlyArray<AnyReplica>> = Exclude<
  Needs<A>,
  Transport | KitGives<Rs>
>;

type OwnLayer<
  A extends AnyActor,
  Rs extends ReadonlyArray<AnyReplica>,
> = Layer.Layer<Own<A, Rs>, never, Transport | KitGives<Rs>>;

interface Options<Rs, L> {
  readonly replicas?: Rs;
  readonly layer?: L;
}

type UiOptions<A extends AnyActor, Rs extends ReadonlyArray<AnyReplica>> = [
  Own<A, Rs>,
] extends [never]
  ? [options?: Options<Rs, Layer.Layer<never>>]
  : [
      options: Options<Rs, OwnLayer<A, Rs>> & {
        readonly layer: OwnLayer<A, Rs>;
      },
    ];

export const ui = <
  D extends AnyDefinition,
  A extends AnyActor,
  const Rs extends ReadonlyArray<AnyReplica> = readonly [],
>(
  definition: D,
  App: ViewOf<A>,
  ...[options]: UiOptions<A, Rs>
): PluginUi<D, A> => {
  const replicas = (options?.replicas ?? []) as ReadonlyArray<AnyReplica>;
  const own = (options?.layer ?? Layer.empty) as Layer.Layer<any>;
  return {
    definition,
    App,
    mount: (element, given = {}) => {
      const root = createRoot(element);
      root.render(
        <Accounts
          App={App}
          device={deviceHere()}
          transport={given.transport ?? Transports.real}
          replicas={replicas}
          own={own}
        />,
      );
      return () => root.unmount();
    },
    tidy: (plan) => tidyWith(deviceHere(), replicas)(plan),
  };
};
