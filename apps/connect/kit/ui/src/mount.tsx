import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Exit, Fiber, Layer, Scope, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Kabuki, View } from '@kestack/kabuki/react';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { ViewOf } from '@kestack/kabuki/react/types';
import type { AnyActor, Needs } from '@kestack/kabuki/types';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import type { AnyDefinition } from '@kestack/connect-plugin-contract';
import {
  type AppOf,
  pageOf,
  type PageView,
  type Shows,
  Still,
} from './actor-page/index.js';
import { Accounts, accountsViewOf } from './actor-accounts/index.js';
import type { Loaded } from './services/here/contract/index.js';
import { deviceWord, layer as hereLayer } from './services/here/real/index.js';
import { Host, type HostService } from './services/host/contract/index.js';
import {
  connectToHub,
  hostOver,
  NOT_FRAMED,
  parentHub,
  tellHubFailed,
} from './services/host/real/index.js';
import { fakeHost } from './services/host/fake/index.js';
import { openingLayer } from './services/opening/real/index.js';
import { fakeConnect } from './fake-connect.js';
import { type KitGives, kitLayer } from './store/kit.js';
import { type Device, deviceFor } from './store/tree/tree.js';
import type { Transport } from './shared/index.js';
import {
  type AnyCard,
  type AnyCollection,
  applyPage,
  cardsOf,
  type FakeMode,
  FakeModeContext,
  type FakeOption,
  HostContext,
  prepareDocument,
  Transports,
} from './shared/index.js';

export interface MountOptions {
  readonly port?: Port | undefined;
  readonly host?: Layer.Layer<Host> | undefined;
  readonly transport?: Layer.Layer<Transport> | undefined;
  readonly reload?: (() => void) | undefined;
}

export interface PluginUi<D extends AnyDefinition, A extends AnyActor> {
  readonly definition: D;
  readonly App: ViewOf<A>;
  readonly Page: PageView;
  readonly cards: ReadonlyMap<string, AnyCard>;
  readonly mount: (root: HTMLElement, options?: MountOptions) => () => void;
  readonly start: (options?: MountOptions) => () => void;
}

const pagesClosing = () => {
  const open = new Set<Promise<void>>();
  return {
    opened: () => {
      let done = () => {};
      const closed = new Promise<void>((resolve) => (done = resolve));
      open.add(closed);
      void closed.then(() => open.delete(closed));
      return done;
    },
    closed: () => Promise.all(open).then(() => undefined),
  };
};

type Pages = ReturnType<typeof pagesClosing>;

function Mounted({
  Page,
  title,
  layer,
  pages,
}: {
  readonly Page: PageView;
  readonly title: string;
  readonly layer: Layer.Layer<any>;
  readonly pages: Pages;
}) {
  const [runtime, setRuntime] = useState<ReturnType<
    typeof Runtime.make<PageView['actor']>
  > | null>(null);
  useEffect(() => {
    const closed = pages.opened();
    const made = Runtime.make(Page.actor, { layer });
    setRuntime(made);
    return () => {
      setRuntime(null);
      void made.dispose().then(closed, closed);
    };
  }, [Page, layer, pages]);
  return runtime === null ? (
    <Still title={title} />
  ) : (
    <Kabuki of={runtime} view={Page} />
  );
}

interface Built {
  readonly host: HostService;
  readonly device: Device;
  readonly transport: Context.Context<Transport>;
}

const sameLoaded = (one: Loaded, other: Loaded) =>
  one.version === other.version && one.update === other.update;

function Opened({
  Page,
  title,
  built,
  collections,
  own,
  reload,
}: {
  readonly Page: PageView;
  readonly title: string;
  readonly built: Built;
  readonly collections: ReadonlyArray<AnyCollection>;
  readonly own: Layer.Layer<any>;
  readonly reload: () => void;
}) {
  const pages = useMemo(pagesClosing, []);
  const { device } = built;
  const [runtime, setRuntime] = useState<ReturnType<
    typeof Runtime.make<typeof Accounts>
  > | null>(null);
  useEffect(() => {
    const made = Runtime.make(Accounts, {
      layer: Layer.mergeAll(
        Layer.succeed(Host, built.host),
        Layer.succeedContext(built.transport),
        openingLayer({ device, closed: pages.closed, reload }),
      ),
    });
    setRuntime(made);
    return () => {
      setRuntime(null);
      void made.dispose();
    };
  }, [built, device, pages, reload]);
  const AccountsView = useMemo(() => {
    const here = hereLayer({
      usage: device.usage,
      loaded: built.host.page.pipe(
        Stream.map(({ version, update }): Loaded => ({
          version: version?.version ?? null,
          update: update?.state ?? null,
        })),
        Stream.changesWith(sameLoaded),
      ),
      onClear: () => void runtime?.root.send({ _tag: 'ClearAsked' }),
    });
    const layers = new Map<string, Layer.Layer<any>>();
    const layerOf = (account: string) => {
      let found = layers.get(account);
      if (found === undefined)
        layers.set(
          account,
          (found = own.pipe(
            Layer.provideMerge(
              kitLayer({
                account,
                collections,
                device,
                here,
                host: Layer.succeed(Host, built.host),
              }),
            ),
            Layer.provideMerge(Layer.succeedContext(built.transport)),
          )),
        );
      return found;
    };
    return accountsViewOf({
      title,
      device: deviceWord(),
      Frame: ({ children }) => <Still title={title}>{children}</Still>,
      page: (account) => (
        <Mounted
          key={account}
          Page={Page}
          title={title}
          layer={layerOf(account)}
          pages={pages}
        />
      ),
    });
  }, [runtime, device, own, collections, built, title, Page, pages]);
  return runtime === null ? (
    <Still title={title} />
  ) : (
    <Kabuki of={runtime} view={AccountsView} />
  );
}

function Hosted({
  Page,
  title,
  transport,
  host,
  collections,
  own,
  reload,
}: {
  readonly Page: PageView;
  readonly title: string;
  readonly transport: (host: HostService) => Layer.Layer<Transport>;
  readonly host: Layer.Layer<Host>;
  readonly collections: ReadonlyArray<AnyCollection>;
  readonly own: Layer.Layer<any>;
  readonly reload: () => void;
}) {
  const [built, setBuilt] = useState<Built | null>(null);
  useEffect(() => {
    const scope = Effect.runSync(Scope.make());
    const fiber = Effect.runFork(
      Effect.gen(function* () {
        const made = Context.get(
          yield* Layer.buildWithScope(host, scope),
          Host,
        );
        const storage = yield* made.storage;
        const given = yield* Layer.buildWithScope(transport(made), scope);
        setBuilt({ host: made, device: deviceFor(storage), transport: given });
      }),
    );
    return () => {
      setBuilt(null);
      Effect.runFork(
        Effect.andThen(Fiber.interrupt(fiber), Scope.close(scope, Exit.void)),
      );
    };
  }, [transport, host]);
  return (
    <HostContext value={built?.host ?? null}>
      {built === null ? (
        <Still title={title} />
      ) : (
        <Opened
          Page={Page}
          title={title}
          built={built}
          collections={collections}
          own={own}
          reload={reload}
        />
      )}
    </HostContext>
  );
}

const fakeAppOf = View.app as unknown as (
  view: PageView,
  setup: {
    readonly name: string;
    readonly layer: FakeOption['world']['layer'];
  },
) => { (): ReactNode; readonly useRuntime: () => AppRuntime };

function Faked({
  Page,
  definition,
  fake,
  host,
  startOpen,
  onTurnOff,
}: {
  readonly Page: PageView;
  readonly definition: AnyDefinition;
  readonly fake: FakeOption;
  readonly host: Layer.Layer<Host>;
  readonly startOpen: boolean;
  readonly onTurnOff: () => void;
}) {
  const { name } = definition;
  const [hostService, setHostService] = useState<HostService | null>(null);
  const world = useMemo(
    () => fakeConnect.withAgent(definition, fake.world),
    [definition, fake],
  );
  const App = useMemo(
    () => fakeAppOf(Page, { name: `${name}:fake`, layer: world.layer }),
    [Page, name, world],
  );
  const app = App.useRuntime();
  useEffect(() => {
    const scope = Effect.runSync(Scope.make());
    const fiber = Effect.runFork(
      Effect.gen(function* () {
        const built = Context.get(
          yield* Layer.buildWithScope(host, scope),
          Host,
        );
        setHostService(built);
        yield* Stream.runForEach(
          built.page.pipe(Stream.zipWithIndex),
          ([page, at]) =>
            Effect.andThen(
              Effect.sync(() => applyPage(page)),
              at === 0 ? built.ready : Effect.void,
            ),
        );
      }),
    );
    return () => {
      Effect.runFork(
        Effect.andThen(Fiber.interrupt(fiber), Scope.close(scope, Exit.void)),
      );
    };
  }, [host]);
  const { Stories } = fake;
  const mode = useMemo<FakeMode>(
    () => ({
      on: true,
      turnOn: null,
      stories: (trigger) => (
        <Stories
          app={app}
          actor={Page.actor}
          world={world}
          trigger={trigger}
          startOpen={startOpen}
          storageKey={storyKeyOf(name)}
          onTurnOff={onTurnOff}
        />
      ),
    }),
    [Stories, app, Page, world, startOpen, name, onTurnOff],
  );
  return (
    <HostContext value={hostService}>
      <FakeModeContext value={mode}>
        <div className="h-full">
          <App />
        </div>
      </FakeModeContext>
    </HostContext>
  );
}

const fakeKeyOf = (name: string) => `connect:fake:${name}`;

const storyKeyOf = (name: string) => `connect:fake:${name}:story`;

const session = () => {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
};

function Root({
  definition,
  fake,
  host,
  Page,
  real,
}: {
  readonly definition: AnyDefinition;
  readonly fake: FakeOption | undefined;
  readonly host: Layer.Layer<Host>;
  readonly Page: PageView;
  readonly real: ReactNode;
}) {
  const { name } = definition;
  const [on, setOn] = useState(
    () => fake !== undefined && session()?.getItem(fakeKeyOf(name)) === 'on',
  );
  const [justTurnedOn, setJustTurnedOn] = useState(false);
  const turnOff = useMemo(
    () => () => {
      session()?.removeItem(fakeKeyOf(name));
      session()?.removeItem(storyKeyOf(name));
      setJustTurnedOn(false);
      setOn(false);
    },
    [name],
  );
  const mode = useMemo<FakeMode>(
    () => ({
      on: false,
      turnOn:
        fake === undefined
          ? null
          : () => {
              session()?.setItem(fakeKeyOf(name), 'on');
              setJustTurnedOn(true);
              setOn(true);
            },
      stories: null,
    }),
    [fake, name],
  );
  if (on && fake !== undefined)
    return (
      <Faked
        Page={Page}
        definition={definition}
        fake={fake}
        host={host}
        startOpen={justTurnedOn}
        onTurnOff={turnOff}
      />
    );
  return <FakeModeContext value={mode}>{real}</FakeModeContext>;
}

const reloadHere = () => globalThis.location?.reload();

const ROOT = 'root';

const rootHere = (): HTMLElement => {
  const found = document.getElementById(ROOT);
  if (found !== null) return found;
  const made = document.createElement('div');
  made.id = ROOT;
  document.body.append(made);
  return made;
};

const transportOf =
  (given: Layer.Layer<Transport> | undefined) => (host: HostService) =>
    given ?? Transports.host.pipe(Layer.provide(Layer.succeed(Host, host)));

const hostOf = (given: MountOptions): Layer.Layer<Host> | string => {
  if (given.host !== undefined) return given.host;
  if (given.port !== undefined) return hostOver(given.port);
  const hub = parentHub();
  if (hub !== null) return hostOver(connectToHub(hub));
  return given.transport === undefined
    ? NOT_FRAMED
    : fakeHost({ storage: 'persistent' }).layer;
};

type Own<A extends AnyActor, Cs extends ReadonlyArray<AnyCollection>> = Exclude<
  Needs<A>,
  Transport | KitGives<Cs>
>;

type OwnLayer<
  A extends AnyActor,
  Cs extends ReadonlyArray<AnyCollection>,
> = Layer.Layer<Own<A, Cs>, never, Transport | KitGives<Cs>>;

interface Options<S, Cs, L> {
  readonly shows: S;
  readonly collections?: Cs;
  readonly layer?: L;
  readonly fake?: FakeOption;
  readonly cards?: ReadonlyArray<AnyCard>;
}

type UiOptions<
  A extends AnyActor,
  S extends Shows,
  Cs extends ReadonlyArray<AnyCollection>,
> = [Own<A, Cs>] extends [never]
  ? Options<S, Cs, Layer.Layer<never>>
  : Options<S, Cs, OwnLayer<A, Cs>> & { readonly layer: OwnLayer<A, Cs> };

export const ui = <
  D extends AnyDefinition,
  A extends AnyActor,
  const S extends Shows,
  const Cs extends ReadonlyArray<AnyCollection> = readonly [],
>(
  definition: D,
  App: ViewOf<A> & AppOf<A, S>,
  options: UiOptions<A, S, Cs>,
): PluginUi<D, A> => {
  const collections = (options.collections ??
    []) as ReadonlyArray<AnyCollection>;
  const own = (options.layer ?? Layer.empty) as Layer.Layer<any>;
  const cards = cardsOf(definition, options.cards ?? []);
  const Page = pageOf({
    definition,
    cards,
    title: definition.title,
    shows: options.shows,
    App: App as unknown as ViewOf<AnyActor>,
  });
  const mount = (element: HTMLElement, given: MountOptions = {}) => {
    try {
      return mounted(element, given);
    } catch (cause) {
      const hub = parentHub();
      if (hub !== null)
        tellHubFailed(
          hub,
          cause instanceof Error ? cause.message : String(cause),
        );
      throw cause;
    }
  };
  return {
    definition,
    App,
    Page,
    cards,
    mount,
    start: (given) => mount(rootHere(), given),
  };
  function mounted(element: HTMLElement, given: MountOptions) {
    prepareDocument(definition.title);
    const root = createRoot(element);
    const host = hostOf(given);
    if (typeof host === 'string') {
      root.render(<Still title={definition.title}>{host}</Still>);
      return () => root.unmount();
    }
    root.render(
      <Root
        definition={definition}
        fake={options.fake}
        host={host}
        Page={Page}
        real={
          <Hosted
            Page={Page}
            title={definition.title}
            transport={transportOf(given.transport)}
            host={host}
            collections={collections}
            own={own}
            reload={given.reload ?? reloadHere}
          />
        }
      />,
    );
    return () => {
      root.unmount();
    };
  }
};
