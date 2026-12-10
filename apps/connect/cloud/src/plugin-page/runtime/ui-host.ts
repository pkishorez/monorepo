import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import type { RpcClient } from 'effect/rpc';
import type { Store } from '@kestack/std-toolkit/replica';
import type {
  PageCode,
  Reached,
} from '../../server/rpc/reach/contract/index.ts';
import { type Ask, ConnectUiHost, type Tone } from './host.ts';
import type { PluginComputers } from './links.ts';
import type { CodeUnavailable, Loaded } from './code.ts';
import type { Reaching } from './reach.ts';

export interface PageSource {
  readonly plugin: string;
  readonly reaching: SubscriptionRef.SubscriptionRef<Reaching>;
  readonly reask: Effect.Effect<void>;
  readonly link: (
    computer: string,
    hash: string,
  ) => Layer.Layer<RpcClient.Protocol>;
  readonly load: (
    code: PageCode,
    reached: Reached,
  ) => Effect.Effect<Loaded, CodeUnavailable>;
  readonly store: Layer.Layer<Store>;
  readonly statusPage: (computer: string) => string | null;
}

export interface PageChrome {
  readonly toast: (text: string, tone: Tone) => void;
  readonly confirm: (ask: Ask) => Promise<boolean>;
}

type Shown = Extract<Reaching, { _tag: 'Reached' }>;

const ofPlugin = (reached: Reached) =>
  reached.computers.flatMap((computer) => {
    const own = computer.plugins.find(
      ({ plugin }) => plugin === reached.plugin,
    );
    return own === undefined ? [] : [{ computer, own }];
  });

export const computerCount = (reached: Reached) => ofPlugin(reached).length;

export const computersOf = (shown: Shown, hash: string): PluginComputers => ({
  online: shown.live,
  live: shown.live,
  savedAt: shown.savedAt,
  origins: Object.fromEntries(
    shown.reached.computers.map((computer) => [
      computer.id,
      computer.reachable ? computer.url : null,
    ]),
  ),
  computers: ofPlugin(shown.reached).map(({ computer, own }) => ({
    id: computer.id,
    name: computer.name,
    status: own.status,
    reachable:
      shown.live &&
      computer.reachable &&
      computer.url !== null &&
      own.hash === hash &&
      own.status?._tag === 'Ready',
  })),
});

const sameComputers = (a: PluginComputers, b: PluginComputers) =>
  JSON.stringify(a) === JSON.stringify(b);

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
      computers: SubscriptionRef.changes(source.reaching).pipe(
        Stream.filter((now): now is Shown => now._tag === 'Reached'),
        Stream.map((now) => computersOf(now, hash)),
        Stream.changesWith(sameComputers),
      ),
      link: (computer) => source.link(computer, hash),
      showStatus: (computer) => {
        const url = source.statusPage(computer);
        return url === null ? Effect.void : opened(url);
      },
      toast: (text, tone = 'info') =>
        Effect.sync(() => chrome.toast(text, tone)),
      confirm: (ask) => Effect.promise(() => chrome.confirm(ask)),
      copy: copied,
      open: opened,
    }),
  );

export const pageLayer = (
  source: PageSource,
  chrome: PageChrome,
  loaded: Loaded,
): Layer.Layer<ConnectUiHost | Store> =>
  Layer.mergeAll(uiHostOver(source, chrome, loaded.hash), source.store);
