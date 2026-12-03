import {
  type ComponentType,
  createContext,
  type DependencyList,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Cause,
  Context,
  Effect,
  Fiber,
  Layer,
  type Scope,
  Stream,
} from 'effect';
import { type Rpc, RpcClient, type RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import type { Store } from '@kestack/std-toolkit/replica';
import {
  SandboxApi,
  type SandboxState,
} from '../contract/sandbox-api/index.js';
import {
  type ClientOf,
  clientAt,
  type InstanceAt,
  type PluginInstances,
  PluginLinks,
} from './links.js';

type ContractOf<Rpcs extends Rpc.Any> = {
  readonly name: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
};

export interface PluginPage<Rpcs extends Rpc.Any = any> {
  readonly name: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly Page: ComponentType;
  readonly Nested?: ComponentType;
}

export interface PageParts {
  readonly Page: ComponentType;
  readonly Nested?: ComponentType;
}

export const define = <Rpcs extends Rpc.Any>(
  contract: ContractOf<Rpcs>,
  parts: PageParts,
): PluginPage<Rpcs> => ({ name: contract.name, api: contract.api, ...parts });

export interface HostWires {
  readonly host: Layer.Layer<RpcClient.Protocol, unknown>;
  readonly api: Layer.Layer<RpcClient.Protocol, unknown> | null;
  readonly account: Layer.Layer<PluginLinks | Store> | null;
}

export type HostClient = RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof SandboxApi>,
  RpcClientError
>;

export interface AccountHost<Rpcs extends Rpc.Any = any> {
  readonly instances: Stream.Stream<PluginInstances>;
  readonly at: (
    instance: InstanceAt,
  ) => Effect.Effect<ClientOf<Rpcs> | null, never, Scope.Scope>;
  readonly status: (instance: InstanceAt) => Effect.Effect<void>;
  readonly layer: Layer.Layer<PluginLinks | Store>;
}

export interface PageHost<Rpcs extends Rpc.Any = any> {
  readonly host: HostClient;
  readonly state: SandboxState;
  readonly navigate: (path: string) => void;
  readonly run: <A, E>(effect: Effect.Effect<A, E>) => Promise<A>;
  readonly api: RpcClient.RpcClient<Rpcs, RpcClientError> | null;
  readonly account: AccountHost<Rpcs> | null;
}

type Opening =
  | { readonly _tag: 'Connecting' }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Ready'; readonly host: PageHost };

export const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return typeof error === 'object' && error !== null && 'why' in error
    ? String(error.why)
    : error instanceof Error
      ? error.message
      : String(error);
};

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const clientOf = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  wire: Layer.Layer<RpcClient.Protocol, unknown>,
) =>
  Effect.flatMap(Layer.build(wire), (context) =>
    RpcClient.make(group).pipe(Effect.provideContext(context)),
  );

const accountOf = (page: PluginPage, wire: Layer.Layer<PluginLinks | Store>) =>
  Effect.map(Layer.build(wire), (context): AccountHost => {
    const links = Context.get(context, PluginLinks);
    return {
      instances: links.instances(page.name),
      at: (instance) => clientAt(links, page, instance),
      status: (instance) => links.status(page.name, instance),
      layer: Layer.succeedContext(context),
    };
  });

interface Shared {
  opening: Opening;
  users: number;
  stop: (() => void) | null;
  closing: ReturnType<typeof setTimeout> | null;
  readonly heard: Set<() => void>;
}

const shared = new WeakMap<HostWires, Shared>();

const told = (entry: Shared, opening: Opening) => {
  entry.opening = opening;
  for (const hear of entry.heard) hear();
};

const opened = (page: PluginPage, wires: HostWires, entry: Shared) =>
  Effect.gen(function* () {
    const host = yield* clientOf(SandboxApi, wires.host);
    const api =
      wires.api === null ? null : yield* clientOf(page.api, wires.api);
    const account =
      wires.account === null ? null : yield* accountOf(page, wires.account);
    const navigate = (path: string) => {
      void run(Effect.ignore(host.Navigate({ path, replace: false })));
    };
    yield* Stream.runForEach(host.Watch(), (state) =>
      Effect.sync(() =>
        told(entry, {
          _tag: 'Ready',
          host: { host, state, navigate, run, api, account },
        }),
      ),
    );
  });

const entryOf = (wires: HostWires): Shared => {
  const found = shared.get(wires);
  if (found !== undefined) return found;
  const made: Shared = {
    opening: { _tag: 'Connecting' },
    users: 0,
    stop: null,
    closing: null,
    heard: new Set(),
  };
  shared.set(wires, made);
  return made;
};

const held = (page: PluginPage, wires: HostWires, entry: Shared) => {
  entry.users += 1;
  if (entry.closing !== null) {
    clearTimeout(entry.closing);
    entry.closing = null;
  }
  if (entry.stop !== null) return;
  const fiber = Effect.runFork(
    Effect.scoped(opened(page, wires, entry)).pipe(
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.void
          : Effect.sync(() =>
              told(entry, { _tag: 'Failed', why: whyOf(cause) }),
            ),
      ),
    ),
  );
  entry.stop = () => {
    Effect.runFork(Fiber.interrupt(fiber));
  };
};

const letGo = (wires: HostWires, entry: Shared) => {
  entry.users -= 1;
  if (entry.users > 0) return;
  entry.closing = setTimeout(() => {
    entry.closing = null;
    if (entry.users > 0) return;
    entry.stop?.();
    entry.stop = null;
    shared.delete(wires);
  }, 0);
};

const useOpening = (page: PluginPage, wires: HostWires): Opening => {
  const entry = entryOf(wires);
  useEffect(() => {
    held(page, wires, entry);
    return () => letGo(wires, entry);
  }, [page, wires, entry]);
  return useSyncExternalStore(
    (hear) => {
      entry.heard.add(hear);
      return () => entry.heard.delete(hear);
    },
    () => entry.opening,
    () => entry.opening,
  );
};

const Host = createContext<PageHost | null>(null);

export const failedLine = (why: string): ReactNode => (
  <p style={{ padding: 24, opacity: 0.7 }}>{why}</p>
);

export function HostProvider({
  page,
  wires,
  children,
  connecting = null,
  failed = failedLine,
}: {
  readonly page: PluginPage;
  readonly wires: HostWires;
  readonly children: ReactNode;
  readonly connecting?: ReactNode;
  readonly failed?: (why: string) => ReactNode;
}) {
  const opening = useOpening(page, wires);
  switch (opening._tag) {
    case 'Connecting':
      return connecting;
    case 'Failed':
      return failed(opening.why);
    case 'Ready':
      return <Host.Provider value={opening.host}>{children}</Host.Provider>;
  }
}

export const useHost = <Rpcs extends Rpc.Any = any>(): PageHost<Rpcs> => {
  const host = useContext(Host);
  if (host === null) throw new Error('useHost is used outside a HostProvider');
  return host;
};

export type OneInstanceHost<Rpcs extends Rpc.Any> = PageHost<Rpcs> & {
  readonly api: RpcClient.RpcClient<Rpcs, RpcClientError>;
};

const oneInstance = <Rpcs extends Rpc.Any>(
  host: PageHost<Rpcs>,
): OneInstanceHost<Rpcs> => {
  if (host.api === null)
    throw new Error(
      'This page is opened on every Instance of its Plugin: reach one through useHost().account.',
    );
  return host as OneInstanceHost<Rpcs>;
};

export const useLive = <Rpcs extends Rpc.Any, A, E>(
  make: (api: OneInstanceHost<Rpcs>['api']) => Stream.Stream<A, E>,
  deps: DependencyList,
): { readonly value: A | undefined; readonly failed: string | null } => {
  const { api } = oneInstance(useHost<Rpcs>());
  const [value, setValue] = useState<A | undefined>(undefined);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    const fiber = Effect.runFork(
      Stream.runForEach(make(api), (next) =>
        Effect.sync(() => {
          setValue(() => next);
          setFailed(null);
        }),
      ).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : Effect.sync(() => setFailed(whyOf(cause))),
        ),
      ),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(fiber));
    };
  }, [api, ...deps]);
  return { value, failed };
};

export const hooks = <Rpcs extends Rpc.Any>(_contract: ContractOf<Rpcs>) => ({
  useHost: (): OneInstanceHost<Rpcs> => oneInstance(useHost<Rpcs>()),
  useLive: <A, E>(
    make: (api: OneInstanceHost<Rpcs>['api']) => Stream.Stream<A, E>,
    deps: DependencyList,
  ) => useLive<Rpcs, A, E>(make, deps),
});
