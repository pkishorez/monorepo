import { Context, Effect, Layer, Stream } from 'effect';
import type { RpcClient, RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import type {
  SandboxApi,
  SandboxState,
  Tone,
} from '../contract/sandbox-api/index.js';
import type { OwnInstances } from './links.js';

export interface Ask {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly destructive?: boolean;
}

export interface ConnectUiHostService extends OwnInstances {
  readonly state: Stream.Stream<SandboxState>;
  readonly toast: (text: string, tone?: Tone) => Effect.Effect<void>;
  readonly confirm: (ask: Ask) => Effect.Effect<boolean>;
  readonly copy: (text: string) => Effect.Effect<void>;
  readonly open: (url: string) => Effect.Effect<void>;
}

export class ConnectUiHost extends Context.Service<
  ConnectUiHost,
  ConnectUiHostService
>()('@kestack/connect/ConnectUiHost') {}

export type SandboxClient = RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof SandboxApi>,
  RpcClientError
>;

export const uiHostOver = (
  client: SandboxClient,
  own: OwnInstances,
): Layer.Layer<ConnectUiHost> =>
  Layer.succeed(
    ConnectUiHost,
    ConnectUiHost.of({
      state: client.Watch().pipe(Stream.orDie),
      toast: (text, tone = 'info') =>
        Effect.ignore(client.Toast({ text, tone })),
      confirm: ({ title, body, confirm, destructive = false }) =>
        client
          .Confirm({ title, body, confirm, destructive })
          .pipe(Effect.orElseSucceed(() => false)),
      copy: (text) => Effect.ignore(client.Copy({ text })),
      open: (url) => Effect.ignore(client.Open({ url })),
      instances: own.instances,
      link: own.link,
      showStatus: own.showStatus,
    }),
  );
