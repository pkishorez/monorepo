import { Data, Duration, Effect, Layer, type Scope } from 'effect';
import { type Rpc, RpcClient, type RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import { client, type Port } from '@kestack/rpc-toolkit/rpc/message-port';
import {
  HELLO,
  type Hello,
  SandboxApi,
  type Theme,
  TOKEN_META,
} from '../contract/sandbox-api/index.js';

export {
  SandboxApi,
  SandboxPath,
  SandboxState,
  Theme,
  Tone,
} from '../contract/sandbox-api/index.js';

export class SandboxUnavailable extends Data.TaggedError('SandboxUnavailable')<{
  readonly why: string;
}> {}

export interface Sandbox<Rpcs extends Rpc.Any> {
  readonly host: RpcClient.RpcClient<
    RpcGroup.Rpcs<typeof SandboxApi>,
    RpcClientError
  >;
  readonly api: RpcClient.RpcClient<Rpcs, RpcClientError>;
}

const WAIT = Duration.seconds(10);

const tokenOf = Effect.sync(
  () =>
    globalThis.document
      ?.querySelector(`meta[name="${TOKEN_META}"]`)
      ?.getAttribute('content') ?? null,
);

const portsFor = (token: string) =>
  Effect.callback<readonly [Port, Port]>((resume) => {
    const answered = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (
        event.source !== window.parent ||
        typeof data !== 'object' ||
        data === null ||
        !('type' in data) ||
        data.type !== HELLO ||
        !('token' in data) ||
        data.token !== token ||
        event.ports.length !== 2
      )
        return;
      window.removeEventListener('message', answered);
      resume(Effect.succeed([event.ports[0]!, event.ports[1]!] as const));
    };
    window.addEventListener('message', answered);
    const hello: Hello = { type: HELLO, token };
    window.parent.postMessage(hello, '*');
    return Effect.sync(() => window.removeEventListener('message', answered));
  });

const clientOver = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  port: Port,
) =>
  Effect.flatMap(Layer.build(client(group, port)), (context) =>
    RpcClient.make(group).pipe(Effect.provideContext(context)),
  );

export interface SandboxPorts {
  readonly host: Port;
  readonly api: Port;
}

export const openPorts: Effect.Effect<SandboxPorts, SandboxUnavailable> =
  Effect.gen(function* () {
    const token = yield* tokenOf;
    if (token === null || window.parent === window)
      return yield* new SandboxUnavailable({
        why: 'This page runs only inside Connect, which opens it for its Computer.',
      });
    const [host, api] = yield* portsFor(token).pipe(
      Effect.timeoutOrElse({
        duration: WAIT,
        orElse: () =>
          Effect.fail(
            new SandboxUnavailable({
              why: 'Connect did not answer this page.',
            }),
          ),
      }),
    );
    return { host, api };
  });

export const connect = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
): Effect.Effect<Sandbox<Rpcs>, SandboxUnavailable, Scope.Scope> =>
  Effect.gen(function* () {
    const ports = yield* openPorts;
    const host = yield* clientOver(SandboxApi, ports.host);
    const api = yield* clientOver(group, ports.api);
    return { host, api };
  });

export const applyTheme = (theme: Theme, palette: string) =>
  Effect.sync(() => {
    const root = document.documentElement;
    root.dataset['theme'] = theme;
    root.dataset['uiTheme'] = palette;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
  });
