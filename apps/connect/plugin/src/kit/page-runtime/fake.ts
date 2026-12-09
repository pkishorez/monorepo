import { Effect, Layer, type Scope, SubscriptionRef } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { Store } from '@kestack/std-toolkit/replica';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import type { AnyPluginServer } from '../../contract/index.js';
import type { Reached } from '../../contract/page/index.js';
import { keyOf } from '../links.js';
import type { PluginPage } from '../page.js';
import { inTab } from '../tab.js';
import type { Reaching } from './reach.js';
import type { PageSource } from './ui-host.js';

export interface FakeComputer {
  readonly id: string;
  readonly name: string;
  readonly reachable: boolean;
  readonly instances: ReadonlyArray<string>;
}

export const FAKE_HASH = 'f'.repeat(64);

export const FAKE_COMPUTERS: ReadonlyArray<FakeComputer> = [
  { id: 'ada', name: 'Ada-MacBook', reachable: true, instances: ['default'] },
  { id: 'studio', name: 'Studio', reachable: true, instances: ['default'] },
  { id: 'nas', name: 'Basement NAS', reachable: false, instances: ['default'] },
];

export interface FakeOptions {
  readonly page: PluginPage;
  readonly server: AnyPluginServer;
  readonly computers?: ReadonlyArray<FakeComputer>;
  readonly database?: string;
  readonly store?: Layer.Layer<Store>;
}

const reachedOf = (
  server: AnyPluginServer,
  computers: ReadonlyArray<FakeComputer>,
): Reached => ({
  plugin: server.contract.name,
  title: server.contract.title,
  code: { hash: FAKE_HASH, base: '', withKey: false, files: {} },
  computers: computers.map((computer) => ({
    id: computer.id,
    name: computer.name,
    reachable: computer.reachable,
    url: computer.reachable ? `https://${computer.id}.fake` : null,
    key: `${server.contract.name}.fake`,
    instances: computer.instances.map((name) => ({
      plugin: server.contract.name,
      name,
      hash: FAKE_HASH,
      status: { _tag: 'Ready' as const },
    })),
  })),
});

const away = Layer.effect(RpcClient.Protocol, Effect.never);

export const fakeSource = (
  options: FakeOptions,
): Effect.Effect<PageSource, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const computers = options.computers ?? FAKE_COMPUTERS;
    const database = options.database ?? `fake-${options.server.contract.name}`;
    const links = new Map<string, Layer.Layer<RpcClient.Protocol>>();
    for (const computer of computers.filter(({ reachable }) => reachable))
      for (const name of computer.instances)
        links.set(
          keyOf({ computer: computer.id, name }),
          yield* inTab(options.server, {
            database: `${database}/${computer.id}/${name}`,
          }),
        );
    const reaching = yield* SubscriptionRef.make<Reaching>({
      _tag: 'Reached',
      reached: reachedOf(options.server, computers),
      live: true,
      savedAt: Date.now(),
    });
    return {
      plugin: options.server.contract.name,
      local: false,
      reaching,
      reask: Effect.void,
      link: (at) => links.get(keyOf(at)) ?? away,
      load: (code) =>
        Effect.succeed({ hash: code.hash, page: options.page, css: null }),
      store: options.store ?? IdbStore.make({ name: `${database}/page` }),
      statusPage: () => null,
    };
  });
