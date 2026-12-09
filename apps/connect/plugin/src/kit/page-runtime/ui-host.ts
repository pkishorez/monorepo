import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import type { RpcClient } from 'effect/rpc';
import type { Store } from '@kestack/std-toolkit/replica';
import type { PageCode, Reached } from '../../contract/page/index.js';
import { type Ask, ConnectUiHost, type Tone } from '../host.js';
import { instanceApi, type InstanceApi } from '../instance.js';
import type { InstanceAt, PluginInstances } from '../links.js';
import type { CodeUnavailable, Loaded } from './code.js';
import type { Reaching } from './reach.js';

export interface PageSource {
  readonly plugin: string;
  readonly local: boolean;
  readonly reaching: SubscriptionRef.SubscriptionRef<Reaching>;
  readonly reask: Effect.Effect<void>;
  readonly link: (
    at: InstanceAt,
    hash: string,
  ) => Layer.Layer<RpcClient.Protocol>;
  readonly load: (
    code: PageCode,
    reached: Reached,
  ) => Effect.Effect<Loaded, CodeUnavailable>;
  readonly store: Layer.Layer<Store>;
  readonly statusPage: (at: InstanceAt) => string | null;
}

export interface PageChrome {
  readonly toast: (text: string, tone: Tone) => void;
  readonly confirm: (ask: Ask) => Promise<boolean>;
}

type Shown = Extract<Reaching, { _tag: 'Reached' }>;

const ofPlugin = (reached: Reached) =>
  reached.computers
    .map((computer) => ({
      computer,
      instances: computer.instances.filter(
        (instance) => instance.plugin === reached.plugin,
      ),
    }))
    .filter(({ instances }) => instances.length > 0);

export const instanceCount = (reached: Reached) =>
  ofPlugin(reached).reduce((sum, { instances }) => sum + instances.length, 0);

export const instancesOf = (shown: Shown, hash: string): PluginInstances => ({
  online: shown.live,
  live: shown.live,
  savedAt: shown.savedAt,
  origins: Object.fromEntries(
    shown.reached.computers.map((computer) => [
      computer.id,
      computer.reachable ? computer.url : null,
    ]),
  ),
  computers: ofPlugin(shown.reached).map(({ computer, instances }) => {
    const reachable = shown.live && computer.reachable && computer.url !== null;
    return {
      id: computer.id,
      name: computer.name,
      reachable,
      instances: instances.map((instance) => ({
        name: instance.name,
        status: instance.status,
        reachable:
          reachable &&
          instance.hash === hash &&
          instance.status?._tag === 'Ready',
      })),
    };
  }),
});

const sameInstances = (a: PluginInstances, b: PluginInstances) =>
  JSON.stringify(a) === JSON.stringify(b);

const LOCAL_INSTANCE = 'default';

const copied = (text: string) =>
  Effect.promise(() =>
    navigator.clipboard.writeText(text).catch(() => undefined),
  );

const opened = (url: string) =>
  Effect.sync(() => void window.open(url, '_blank', 'noopener'));

export const uiHostOver = (
  source: PageSource,
  chrome: PageChrome,
  hash: string,
): Layer.Layer<ConnectUiHost> =>
  Layer.succeed(
    ConnectUiHost,
    ConnectUiHost.of({
      instances: SubscriptionRef.changes(source.reaching).pipe(
        Stream.filter((now): now is Shown => now._tag === 'Reached'),
        Stream.map((now) => instancesOf(now, hash)),
        Stream.changesWith(sameInstances),
      ),
      link: (at) => source.link(at, hash),
      showStatus: (at) => {
        const url = source.statusPage(at);
        return url === null ? Effect.void : opened(url);
      },
      toast: (text, tone = 'info') =>
        Effect.sync(() => chrome.toast(text, tone)),
      confirm: (ask) => Effect.promise(() => chrome.confirm(ask)),
      copy: copied,
      open: opened,
    }),
  );

const localInstance = (
  source: PageSource,
  loaded: Loaded,
  reached: Reached,
): Layer.Layer<InstanceApi> | null => {
  const computer = reached.computers[0];
  return !source.local || computer === undefined
    ? null
    : instanceApi(
        loaded.page,
        source.link(
          { computer: computer.id, name: LOCAL_INSTANCE },
          loaded.hash,
        ),
      );
};

export const pageLayer = (
  source: PageSource,
  chrome: PageChrome,
  loaded: Loaded,
  reached: Reached,
): Layer.Layer<ConnectUiHost | Store> =>
  Layer.mergeAll(
    uiHostOver(source, chrome, loaded.hash),
    source.store,
    localInstance(source, loaded, reached) ?? Layer.empty,
  );
