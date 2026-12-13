import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Context,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Scope,
  Stream,
} from 'effect';
import {
  CircleAlertIcon,
  CloudOffIcon,
  EraserIcon,
  MonitorIcon,
  WifiOffIcon,
} from 'lucide-react';
import { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import type { ViewOf } from '@kestack/kabuki/react/types';
import type { AnyActor, Needs } from '@kestack/kabuki/types';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { AnyDefinition } from '../shared/index.js';
import {
  type AppOf,
  pageOf,
  type PageView,
  type Shows,
  Still,
} from './actor-page/index.js';
import { deviceWord, layer as hereLayer } from './services/here/real/index.js';
import { Host, type HostService } from './services/host/contract/index.js';
import { hostLayer } from './services/host/real/index.js';
import { type AnyReplica, type KitGives, kitLayer } from './store/kit.js';
import { type Device, deviceHere } from './store/tree/tree.js';
import {
  applyInsets,
  HostContext,
  type Reach,
  tellServed,
  Transport,
  Transports,
} from './shared/index.js';

export interface MountOptions {
  readonly port?: Port | undefined;
  readonly onReady?: (() => void) | undefined;
  readonly host?: Layer.Layer<Host> | undefined;
  readonly transport?: Layer.Layer<Transport> | undefined;
  readonly reload?: (() => void) | undefined;
}

export interface PluginUi<D extends AnyDefinition, A extends AnyActor> {
  readonly definition: D;
  readonly App: ViewOf<A>;
  readonly Page: PageView;
  readonly mount: (root: HTMLElement, options?: MountOptions) => () => void;
}

const WAIT = 2_000;

function Mounted({
  Page,
  title,
  layer,
  closed,
}: {
  readonly Page: PageView;
  readonly title: string;
  readonly layer: Layer.Layer<any>;
  readonly closed: RefObject<Promise<void>>;
}) {
  const [runtime, setRuntime] = useState<ReturnType<
    typeof Runtime.make<PageView['actor']>
  > | null>(null);
  useEffect(() => {
    const made = Runtime.make(Page.actor, { layer });
    setRuntime(made);
    return () => {
      setRuntime(null);
      closed.current = made.dispose();
    };
  }, [Page, layer, closed]);
  return runtime === null ? (
    <Still title={title} />
  ) : (
    <Kabuki of={runtime} view={Page} />
  );
}

const notOpenedYet = (
  title: string,
  reach: Reach,
): {
  readonly icon: ReactNode;
  readonly says: string;
  readonly text: string;
  readonly progress: boolean;
} => {
  switch (reach._tag) {
    case 'Offline':
      return {
        icon: <WifiOffIcon />,
        says: `This ${deviceWord()} is offline`,
        text: `Nothing is saved here yet. ${title} opens once you’re back online.`,
        progress: false,
      };
    case 'Silent':
      return {
        icon: <CloudOffIcon />,
        says: 'Connect isn’t answering',
        text: `${title} opens by itself once it does.`,
        progress: true,
      };
    case 'Answers':
      return {
        icon: <MonitorIcon />,
        says: 'Connecting…',
        text: 'Reaching your Computers. The first time takes a moment.',
        progress: true,
      };
  }
};

function NotOpenedYet({
  title,
  reach,
}: {
  readonly title: string;
  readonly reach: Reach;
}) {
  const { icon, says, text, progress } = notOpenedYet(title, reach);
  return (
    <Still title={title}>
      <PageMessage
        icon={icon}
        title={says}
        progress={progress}
        className="h-full"
      >
        {text}
      </PageMessage>
    </Still>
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
  return (
    <Still title={title}>
      <PageMessage
        icon={failed === null ? <EraserIcon /> : <CircleAlertIcon />}
        title={
          failed === null ? `Clearing ${title}…` : `Couldn’t clear all of it`
        }
        progress={failed === null}
        action={
          failed === null ? undefined : (
            <Button onClick={onReload}>Reload</Button>
          )
        }
        className="h-full"
      >
        {failed ?? 'The page reloads by itself.'}
      </PageMessage>
    </Still>
  );
}

const follow = (
  device: Device,
  set: (account: string) => void,
  reached: (reach: Reach) => void,
  initial: string | null = null,
) =>
  Effect.gen(function* () {
    let current = initial;
    if (current !== null) {
      set(current);
      yield* Effect.forkScoped(
        Effect.andThen(device.tidy, device.remember(current)).pipe(
          Effect.ignore,
        ),
      );
    } else {
      current = yield* device.lastAccount;
      if (current !== null) set(current);
    }
    const transport = yield* Transport;
    yield* Effect.forkScoped(
      Stream.runForEach(transport.reach, (reach) =>
        Effect.sync(() => reached(reach)),
      ),
    );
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

const whyOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

function Accounts({
  Page,
  title,
  device,
  transport,
  host,
  replicas,
  own,
  reload,
}: {
  readonly Page: PageView;
  readonly title: string;
  readonly device: Device;
  readonly transport: (host: HostService) => Layer.Layer<Transport>;
  readonly host: Layer.Layer<Host>;
  readonly replicas: ReadonlyArray<AnyReplica>;
  readonly own: Layer.Layer<any>;
  readonly reload: () => void;
}) {
  const [given, setGiven] = useState<Context.Context<Transport> | null>(null);
  const [hostService, setHostService] = useState<HostService | null>(null);
  const [insetsReady, setInsetsReady] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  const [reach, setReach] = useState<Reach>({ _tag: 'Answers' });
  const [waited, setWaited] = useState(false);
  const [clearing, setClearing] = useState<{
    readonly failed: string | null;
  } | null>(null);
  const sentReady = useRef(false);

  useEffect(() => {
    sentReady.current = false;
    setInsetsReady(false);
    const scope = Effect.runSync(Scope.make());
    const fiber = Effect.runFork(
      Effect.gen(function* () {
        const hostContext = yield* Layer.buildWithScope(host, scope);
        const currentHost = Context.get(hostContext, Host);
        const transportContext = yield* Layer.buildWithScope(
          transport(currentHost),
          scope,
        );
        setGiven(transportContext);
        setHostService(currentHost);
        let first = true;
        const firstAccount = yield* Deferred.make<string | null>();
        yield* Effect.forkIn(
          Stream.runForEach(currentHost.state, (next) =>
            Effect.gen(function* () {
              if (currentHost.framed) applyInsets(next.insets, next.screen);
              if (first) {
                first = false;
                setInsetsReady(true);
                yield* Deferred.succeed(
                  firstAccount,
                  currentHost.framed ? (next.account ?? null) : null,
                );
              }
            }),
          ).pipe(
            Effect.ensuring(
              Effect.ignore(Deferred.succeed(firstAccount, null)),
            ),
          ),
          scope,
        );
        const initial = currentHost.framed
          ? yield* Deferred.await(firstAccount)
          : null;
        yield* follow(device, setAccount, setReach, initial).pipe(
          Effect.provide(transportContext),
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
  }, [device, transport, host]);

  useEffect(() => {
    if (hostService === null || !insetsReady || sentReady.current) return;
    sentReady.current = true;
    Effect.runFork(hostService.ready);
  }, [hostService, insetsReady]);

  const here = useMemo(
    () =>
      hereLayer({
        usage: device.usage,
        onClear: () => setClearing({ failed: null }),
      }),
    [device],
  );
  const closed = useRef(Promise.resolve());
  const wiping = clearing !== null;
  useEffect(() => {
    if (!wiping) return;
    closed.current
      .then(() => Effect.runPromise(device.keepAccounts([])))
      .then(reload, (cause) => setClearing({ failed: whyOf(cause) }));
  }, [wiping, device, reload]);
  const layer = useMemo(
    () =>
      given === null || hostService === null || account === null
        ? null
        : own.pipe(
            Layer.provideMerge(
              kitLayer({
                account,
                replicas,
                device,
                here,
                host: Layer.succeed(Host, hostService),
              }),
            ),
            Layer.provideMerge(Layer.succeedContext(given)),
          ),
    [given, hostService, account, replicas, device, here, own],
  );
  const content =
    clearing !== null ? (
      <Clearing title={title} failed={clearing.failed} onReload={reload} />
    ) : layer !== null ? (
      <Mounted
        key={account}
        Page={Page}
        title={title}
        layer={layer}
        closed={closed}
      />
    ) : waited || reach._tag !== 'Answers' ? (
      <NotOpenedYet title={title} reach={reach} />
    ) : (
      <Still title={title} />
    );
  return <HostContext value={hostService}>{content}</HostContext>;
}

const reloadHere = () => globalThis.location?.reload();

const transportOf =
  (given: Layer.Layer<Transport> | undefined) => (host: HostService) =>
    given ?? Transports.over(host.fetch);

type Own<A extends AnyActor, Rs extends ReadonlyArray<AnyReplica>> = Exclude<
  Needs<A>,
  Transport | KitGives<Rs>
>;

type OwnLayer<
  A extends AnyActor,
  Rs extends ReadonlyArray<AnyReplica>,
> = Layer.Layer<Own<A, Rs>, never, Transport | KitGives<Rs>>;

interface Options<S, Rs, L> {
  readonly shows: S;
  readonly replicas?: Rs;
  readonly layer?: L;
}

type UiOptions<
  A extends AnyActor,
  S extends Shows,
  Rs extends ReadonlyArray<AnyReplica>,
> = [Own<A, Rs>] extends [never]
  ? Options<S, Rs, Layer.Layer<never>>
  : Options<S, Rs, OwnLayer<A, Rs>> & { readonly layer: OwnLayer<A, Rs> };

export const ui = <
  D extends AnyDefinition,
  A extends AnyActor,
  const S extends Shows,
  const Rs extends ReadonlyArray<AnyReplica> = readonly [],
>(
  definition: D,
  App: ViewOf<A> & AppOf<A, S>,
  options: UiOptions<A, S, Rs>,
): PluginUi<D, A> => {
  const replicas = (options.replicas ?? []) as ReadonlyArray<AnyReplica>;
  const own = (options.layer ?? Layer.empty) as Layer.Layer<any>;
  const Page = pageOf({
    title: definition.title,
    shows: options.shows,
    App: App as unknown as ViewOf<AnyActor>,
  });
  return {
    definition,
    App,
    Page,
    mount: (element, given = {}) => {
      if (given.transport === undefined) tellServed(null);
      const host =
        given.host ?? hostLayer({ port: given.port, onReady: given.onReady });
      const root = createRoot(element);
      root.render(
        <Accounts
          Page={Page}
          title={definition.title}
          device={deviceHere()}
          transport={transportOf(given.transport)}
          host={host}
          replicas={replicas}
          own={own}
          reload={given.reload ?? reloadHere}
        />,
      );
      return () => {
        root.unmount();
      };
    },
  };
};
