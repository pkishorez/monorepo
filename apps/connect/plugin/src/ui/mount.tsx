import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Exit, Fiber, Layer, Scope, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import type { ViewOf } from '@kestack/kabuki/react/types';
import type { AnyActor, Needs } from '@kestack/kabuki/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { AnyDefinition } from '../shared/index.js';
import { followFrameInsets } from './frame/space.js';
import { aboutAsked, forgetAboutAsked } from './shell/about/browser.js';
import { HereContext } from './shell/about/here.js';
import { NotWorking } from './shell/not-working.js';
import { workingOf } from './working.js';
import { type AnyReplica, type KitGives, kitLayer } from './store/kit.js';
import { tidyWith } from './store/tree/tidy.js';
import { type Device, deviceHere } from './store/tree/tree.js';
import { type Session, Transport, Transports } from './transport.js';

export interface PluginUi<D extends AnyDefinition, A extends AnyActor> {
  readonly definition: D;
  readonly App: ViewOf<A>;
  readonly mount: (
    root: HTMLElement,
    options?: {
      readonly transport?: Layer.Layer<Transport>;
      readonly reload?: () => void;
    },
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

function NotOpenedYet({ trouble }: { readonly trouble: string | null }) {
  return (
    <div className="flex flex-col gap-1 p-4 text-caption text-muted-foreground">
      <p>Open this page once online, and it keeps a copy for offline.</p>
      {trouble !== null && (
        <p role="status">Couldn’t learn your account here: {trouble}.</p>
      )}
    </div>
  );
}

function Clearing({
  title,
  failed,
  onReload,
}: {
  readonly title: string;
  readonly failed: string | null;
  readonly onReload: () => void;
}) {
  if (failed === null)
    return (
      <p
        role="status"
        className="flex items-center gap-2 p-4 text-caption text-muted-foreground"
      >
        <Spinner aria-hidden />
        Clearing {title} on this device…
      </p>
    );
  return (
    <div className="flex flex-col items-start gap-3 p-4">
      <p role="alert" className="text-body text-pretty">
        Couldn’t clear all of {title} here. {failed}
      </p>
      <Button variant="secondary" onClick={onReload}>
        Reload
      </Button>
    </div>
  );
}

const follow = (
  device: Device,
  set: (account: string) => void,
  seen: (session: Session) => void,
  troubled: (why: string | null) => void,
) =>
  Effect.gen(function* () {
    let current = yield* device.lastAccount;
    if (current !== null) set(current);
    const transport = yield* Transport;
    if (transport.trouble !== undefined)
      yield* Effect.forkScoped(
        Stream.runForEach(transport.trouble, (why) =>
          Effect.sync(() => troubled(why)),
        ),
      );
    yield* Stream.runForEach(transport.session, (session) =>
      Effect.andThen(
        session.account === current
          ? Effect.void
          : Effect.andThen(
              device.remember(session.account),
              Effect.sync(() => {
                current = session.account;
                set(session.account);
              }),
            ),
        Effect.sync(() => seen(session)),
      ),
    );
  });

const whyOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

function Accounts<A extends AnyActor>({
  App,
  title,
  device,
  transport,
  replicas,
  own,
  reload,
}: {
  readonly App: ViewOf<A>;
  readonly title: string;
  readonly device: Device;
  readonly transport: Layer.Layer<Transport>;
  readonly replicas: ReadonlyArray<AnyReplica>;
  readonly own: Layer.Layer<any>;
  readonly reload: () => void;
}) {
  const [given, setGiven] = useState<Context.Context<Transport> | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [broken, setBroken] = useState(false);
  const [waited, setWaited] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [open, setOpen] = useState(aboutAsked);
  const [clearing, setClearing] = useState<{
    readonly failed: string | null;
  } | null>(null);
  useEffect(forgetAboutAsked, []);
  useEffect(() => {
    const scope = Effect.runSync(Scope.make());
    const fiber = Effect.runFork(
      Effect.gen(function* () {
        const context = yield* Layer.buildWithScope(transport, scope);
        setGiven(context);
        const seen = (found: Session) => {
          setSession(found);
          setBroken((was) => {
            const working = workingOf(found);
            return working === 'settling' ? was : working === 'broken';
          });
        };
        yield* follow(device, setAccount, seen, setTrouble).pipe(
          Effect.provide(context),
          Effect.scoped,
        );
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
  const here = useMemo(
    () =>
      account === null
        ? null
        : {
            title,
            account,
            session: session?.account === account ? session : null,
            usage: device.usage,
            open,
            onOpenChange: setOpen,
            onClear: () => {
              setOpen(false);
              setClearing({ failed: null });
              Effect.runPromise(device.keepAccounts([])).then(reload, (cause) =>
                setClearing({ failed: whyOf(cause) }),
              );
            },
          },
    [title, account, session, device, open, reload],
  );
  if (clearing !== null)
    return (
      <Clearing title={title} failed={clearing.failed} onReload={reload} />
    );
  if (layer === null || here === null || given === null)
    return waited ? <NotOpenedYet trouble={trouble} /> : null;
  return (
    <HereContext.Provider value={here}>
      {broken && here.session !== null ? (
        <NotWorking
          title={title}
          computers={here.session.computers}
          reload={Context.get(given, Transport).reload}
        />
      ) : (
        <Mounted key={here.account} App={App} layer={layer} />
      )}
    </HereContext.Provider>
  );
}

const reloadHere = () => globalThis.location?.reload();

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
      const unfollow = followFrameInsets();
      const root = createRoot(element);
      root.render(
        <Accounts
          App={App}
          title={definition.title}
          device={deviceHere()}
          transport={given.transport ?? Transports.real}
          replicas={replicas}
          own={own}
          reload={given.reload ?? reloadHere}
        />,
      );
      return () => {
        unfollow();
        root.unmount();
      };
    },
    tidy: (plan) => tidyWith(deviceHere(), replicas)(plan),
  };
};
