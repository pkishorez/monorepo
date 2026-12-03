import {
  type ComponentType,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { QueryCache } from '@kestack/kabuki/query';
import { Kabuki, View } from '@kestack/kabuki/react';
import { Loading, Page, Router, tanstack } from '@kestack/kabuki/routing';
import { Replicas } from '@kestack/std-toolkit/replica';
import {
  type HostClient,
  type PageHost,
  type PageParts,
  useHost,
} from './page.js';
import { hostOver } from './host.js';
import { InstanceApi } from './instance.js';

export interface TreeParts {
  readonly page: unknown;
  readonly live: unknown;
  readonly View: unknown;
  readonly Nested?: unknown;
  readonly replicas?: ReadonlyArray<unknown>;
}

type Drawn = ComponentType<{ readonly instance: unknown }>;

type Part = 'page' | 'nested';

const PartContext = createContext<Part>('page');

interface HostHistory {
  readonly location: {
    readonly pathname: string;
    readonly search: string;
    readonly state: unknown;
  };
  readonly subscribe: (listener: () => void) => () => void;
  readonly push: (path: string, state?: unknown) => void;
  readonly replace: (path: string, state?: unknown) => void;
  readonly go: (by: number) => void;
  readonly seen: (path: string) => void;
}

const parts = (path: string) => {
  const at = path.indexOf('?');
  return at === -1
    ? { pathname: path, search: '' }
    : { pathname: path.slice(0, at), search: path.slice(at) };
};

const historyOver = (host: PageHost): HostHistory => {
  let path = host.state.path;
  let shown = host.state.path;
  let echoes: ReadonlyArray<string> = [];
  const states = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  const moved = (next: string) => {
    if (next === path) return;
    path = next;
    for (const listener of listeners) listener();
  };
  const ask = (next: string, state: unknown, replace: boolean) => {
    states.set(next, state);
    if (next !== shown) echoes = [...echoes, next];
    moved(next);
    void host.run(Effect.ignore(host.host.Navigate({ path: next, replace })));
  };
  const seen = (next: string) => {
    if (next === shown) return;
    shown = next;
    const echo = echoes.indexOf(next);
    if (echo !== -1) {
      echoes = echoes.slice(echo + 1);
      return;
    }
    echoes = [];
    moved(next);
  };
  return {
    get location() {
      return { ...parts(path), state: states.get(path) };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    push: (next, state) => ask(next, state, false),
    replace: (next, state) => ask(next, state, true),
    go: (by) => globalThis.history?.go(by),
    seen,
  };
};

interface Running {
  readonly runtime: Runtime<any>;
  readonly history: HostHistory;
  readonly letHostGo: () => void;
  users: number;
  closing: ReturnType<typeof setTimeout> | null;
}

const LET_GO_AFTER = 1000;

export const tree = (
  contract: { readonly name: string },
  given: TreeParts,
): PageParts => {
  const name = contract.name;
  const PageView = given.View as Drawn;
  const NestedView = given.Nested as Drawn | undefined;
  const replicas = (given.replicas ?? []) as never;
  const Root = Page.define({ pages: { [name]: given.page } } as never) as any;
  const RootLive = Root.build({ pages: { [name]: given.live } });
  const routes = Router.define(Root) as any;

  function Shown({ instance }: { readonly instance: unknown }): ReactNode {
    const part = useContext(PartContext);
    const Chosen = part === 'nested' ? NestedView : PageView;
    return instance === undefined || Chosen === undefined ? null : (
      <Chosen instance={instance} />
    );
  }

  const RootView = View.make(RootLive, (self: any) => (
    <Shown instance={self.children[name]} />
  ));
  const RouterView = Router.view(routes, RootView as never) as any;

  const running = new WeakMap<HostClient, Running>();

  const release = (host: HostClient, entry: Running) => {
    if (entry.closing !== null) clearTimeout(entry.closing);
    entry.closing = setTimeout(() => {
      entry.closing = null;
      if (entry.users > 0) return;
      running.delete(host);
      void entry.runtime.dispose().finally(entry.letHostGo);
    }, LET_GO_AFTER);
  };

  const runningFor = (host: PageHost): Running => {
    const found = running.get(host.host);
    if (found !== undefined) return found;
    const history = historyOver(host);
    const account =
      host.account === null
        ? Layer.empty
        : Replicas.layer(replicas).pipe(Layer.provideMerge(host.account.layer));
    const runtime = Runtime.make(RouterView.actor, {
      layer: Layer.mergeAll(
        tanstack({ history: () => history }),
        Loading.memory(routes, routes.loaders({})),
        QueryCache.layer(),
        hostOver(host.host),
        host.api === null
          ? Layer.empty
          : Layer.succeed(InstanceApi, InstanceApi.of({ client: host.api })),
        account,
      ),
      input: RouterView.startAt(host.state.path),
    } as never);
    const made: Running = {
      runtime,
      history,
      letHostGo: host.hold(),
      users: 0,
      closing: null,
    };
    running.set(host.host, made);
    release(host.host, made);
    return made;
  };

  function Drawn({ part }: { readonly part: Part }) {
    const host = useHost();
    const [entry, setEntry] = useState<Running | null>(
      () => running.get(host.host) ?? null,
    );
    useEffect(() => {
      const held = runningFor(host);
      held.users += 1;
      if (held.closing !== null) {
        clearTimeout(held.closing);
        held.closing = null;
      }
      setEntry(held);
      return () => {
        held.users -= 1;
        if (held.users === 0) release(host.host, held);
      };
    }, [host.host]);
    useEffect(() => {
      entry?.history.seen(host.state.path);
    }, [entry, host.state.path]);
    return entry === null ? null : (
      <PartContext value={part}>
        <Kabuki of={entry.runtime} view={RouterView} />
      </PartContext>
    );
  }

  return {
    Page: () => <Drawn part="page" />,
    ...(NestedView === undefined
      ? {}
      : { Nested: () => <Drawn part="nested" /> }),
  };
};
