import {
  Effect,
  Layer,
  Schedule,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { RpcClient } from 'effect/rpc';
import { Runtime } from '@kestack/kabuki';
import { QueryCache } from '@kestack/kabuki/query';
import { View } from '@kestack/kabuki/react';
import { Loading, Page, Router } from '@kestack/kabuki/routing';
import { Replicas } from '@kestack/std-toolkit/replica';
import { Host } from './host.js';
import {
  type InstanceAt,
  PluginInstances,
  PluginLinks,
  type UiComputer,
} from './links.js';
import type { PageRoute } from './ui.js';

export type Moved =
  | {
      readonly _tag: 'Status';
      readonly plugin: string;
      readonly at: InstanceAt;
    }
  | { readonly _tag: 'Toast'; readonly text: string }
  | { readonly _tag: 'Confirm'; readonly title: string }
  | { readonly _tag: 'Copy'; readonly text: string }
  | { readonly _tag: 'Open'; readonly url: string };

export interface Handle {
  readonly key: string;
  readonly model: any;
  readonly data: any;
  readonly props: any;
  readonly children: any;
  readonly send: (message: object) => void;
  readonly until: (test: (instance: any) => boolean) => Effect.Effect<any>;
}

export const found = <A>(read: () => A | null | undefined) =>
  Effect.suspend(() => {
    const value = read();
    return value === null || value === undefined
      ? Effect.fail('not yet')
      : Effect.succeed(value);
  }).pipe(
    Effect.retry(Schedule.spaced('10 millis')),
    Effect.timeout('5 seconds'),
    Effect.orDie,
  );

export const handle = (read: () => unknown) =>
  found(() => read() as Handle | undefined);

export interface MountOptions {
  readonly computers?: ReadonlyArray<UiComputer>;
  readonly protocol?: (at: InstanceAt) => Layer.Layer<RpcClient.Protocol>;
  readonly layer?: Layer.Layer<any>;
  readonly confirm?: boolean;
}

const NO_PROTOCOL = (): Layer.Layer<RpcClient.Protocol> =>
  Layer.effect(
    RpcClient.Protocol,
    Effect.die(
      'this page is mounted on one Instance: reach it with PluginUi.api',
    ),
  );

const listed = (
  computers: ReadonlyArray<UiComputer>,
  online = true,
  live = true,
): PluginInstances => ({
  online,
  live,
  savedAt: 1_000,
  origins: Object.fromEntries(computers.map(({ id }) => [id, null])),
  computers,
});

export interface MountedUi {
  readonly name: string;
  readonly page: unknown;
  readonly live: unknown;
  readonly replicas?: ReadonlyArray<unknown>;
}

export const mount = (ui: MountedUi, options: MountOptions) =>
  Effect.gen(function* () {
    const instances = yield* SubscriptionRef.make(
      listed(options.computers ?? []),
    );
    const protocolOf = options.protocol ?? NO_PROTOCOL;
    const moved: Array<Moved> = [];
    const links = Layer.succeed(
      PluginLinks,
      PluginLinks.of({
        instances: () => SubscriptionRef.changes(instances),
        protocol: (_, at) => protocolOf(at),
        status: (plugin, at) =>
          Effect.sync(() => void moved.push({ _tag: 'Status', plugin, at })),
      }),
    );
    const host = Layer.succeed(
      Host,
      Host.of({
        state: Stream.never,
        toast: (text) =>
          Effect.sync(() => void moved.push({ _tag: 'Toast', text })),
        confirm: ({ title }) =>
          Effect.sync(() => {
            moved.push({ _tag: 'Confirm', title });
            return options.confirm ?? true;
          }),
        copy: (text) =>
          Effect.sync(() => void moved.push({ _tag: 'Copy', text })),
        open: (url) =>
          Effect.sync(() => void moved.push({ _tag: 'Open', url })),
      }),
    );
    const given = Layer.mergeAll(host, links, options.layer ?? Layer.empty);
    const atRoot = (ui.page as { readonly path?: string }).path === '/';
    const Home = Page.define({ path: '/' });
    const App = Page.define({
      pages: atRoot
        ? { [ui.name]: ui.page as never }
        : { Home, [ui.name]: ui.page as never },
    });
    const AppLive = App.build({
      pages: atRoot
        ? { [ui.name]: ui.live }
        : { Home: Home.build(), [ui.name]: ui.live },
    } as never);
    const routes = Router.define(App);
    const root = Router.view(
      routes,
      View.make(AppLive, () => null),
    );
    const cache = yield* QueryCache;
    const runtime = yield* Runtime.scoped(
      root.actor as never,
      {
        layer: Layer.mergeAll(
          (ui.replicas ?? []).length === 0
            ? given
            : Replicas.layer((ui.replicas ?? []) as never).pipe(
                Layer.provideMerge(given),
              ),
          Loading.memory(routes, routes.loaders({} as never)),
          Layer.succeed(QueryCache, cache),
        ),
      } as never,
    ) as unknown as Effect.Effect<Runtime, never, Scope.Scope>;
    const go = (page?: PageRoute) =>
      runtime.root.send({
        _tag: 'Pushed',
        route: page === undefined ? { _tag: ui.name } : { _tag: ui.name, page },
      } as never);
    const page = (): Handle | undefined =>
      (runtime.root as any).children.page?.children[ui.name];
    return {
      runtime,
      moved,
      go,
      page,
      setComputers: (
        computers: ReadonlyArray<UiComputer>,
        state: { readonly online?: boolean; readonly live?: boolean } = {},
      ) =>
        SubscriptionRef.set(
          instances,
          listed(computers, state.online, state.live),
        ),
    };
  });

export const run = <A>(
  effect: Effect.Effect<A, unknown, Scope.Scope | QueryCache>,
) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(QueryCache.layer())),
  );
