import { Effect, type Layer, Option, Stream, SubscriptionRef } from 'effect';
import { type RpcClient, RpcGroup } from 'effect/rpc';
import {
  client as socketClient,
  type Dial,
  type SocketClose,
} from '@kestack/rpc-toolkit/rpc/websocket';
import {
  KEY_EXPIRED,
  keyProtocols,
  PLUGIN_MISMATCH,
  pluginPath,
} from '../../contract/link/index.js';
import type { Reached, ReachedComputer } from '../../contract/page/index.js';
import type { InstanceAt } from '../links.js';
import type { Reaching } from './reach.js';

const ABNORMAL = 1006;

const REFUSED = new Set([KEY_EXPIRED, PLUGIN_MISMATCH, ABNORMAL]);

export const asksAgain = (close: SocketClose) => REFUSED.has(close.code);

const computerOf = (reached: Reached, id: string): ReachedComputer | null =>
  reached.computers.find((computer) => computer.id === id) ?? null;

const socketOf = (url: string) =>
  url.replace(/^http/, 'ws').replace(/\/+$/, '');

export const linkUrl = (
  reached: Reached,
  at: InstanceAt,
  hash: string,
): string | null => {
  const computer = computerOf(reached, at.computer);
  return computer === null || !computer.reachable || computer.url === null
    ? null
    : `${socketOf(computer.url)}${pluginPath(reached.plugin, at.name, hash)}`;
};

export const linkKey = (reached: Reached, at: InstanceAt): string | null =>
  computerOf(reached, at.computer)?.key ?? null;

const once = <A>(
  reaching: SubscriptionRef.SubscriptionRef<Reaching>,
  read: (reached: Reached) => A | null,
): Effect.Effect<A> =>
  SubscriptionRef.changes(reaching).pipe(
    Stream.map((now) => (now._tag === 'Reached' ? read(now.reached) : null)),
    Stream.filter((found): found is A => found !== null),
    Stream.runHead,
    Effect.flatMap((found) =>
      Option.isSome(found) ? Effect.succeed(found.value) : Effect.never,
    ),
  );

const AnyPluginApi = RpcGroup.make();

export interface LinkOptions {
  readonly reaching: SubscriptionRef.SubscriptionRef<Reaching>;
  readonly reask: Effect.Effect<void>;
  readonly dial?: Dial;
}

export const linkOver =
  (options: LinkOptions) =>
  (at: InstanceAt, hash: string): Layer.Layer<RpcClient.Protocol> =>
    socketClient(AnyPluginApi, {
      url: once(options.reaching, (reached) => linkUrl(reached, at, hash)),
      protocols: once(options.reaching, (reached) => {
        const key = linkKey(reached, at);
        return key === null ? null : keyProtocols(key);
      }),
      watch: {
        closed: (close) => {
          if (asksAgain(close)) Effect.runFork(options.reask);
        },
      },
      ...(options.dial === undefined ? {} : { dial: options.dial }),
    });
