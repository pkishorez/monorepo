import { Context, Effect, Layer, Stream } from 'effect';
import type { RpcClient, RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import type {
  SandboxApi,
  SandboxState,
  Tone,
} from '../contract/sandbox-api/index.js';

export interface Ask {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly destructive?: boolean;
}

export interface HostService {
  readonly state: Stream.Stream<SandboxState>;
  readonly toast: (text: string, tone?: Tone) => Effect.Effect<void>;
  readonly confirm: (ask: Ask) => Effect.Effect<boolean>;
  readonly copy: (text: string) => Effect.Effect<void>;
  readonly open: (url: string) => Effect.Effect<void>;
}

export class Host extends Context.Service<Host, HostService>()(
  '@kestack/connect/Host',
) {}

export type SandboxClient = RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof SandboxApi>,
  RpcClientError
>;

export const hostOver = (client: SandboxClient): Layer.Layer<Host> =>
  Layer.succeed(
    Host,
    Host.of({
      state: client.Watch().pipe(Stream.orDie),
      toast: (text, tone = 'info') =>
        Effect.ignore(client.Toast({ text, tone })),
      confirm: ({ title, body, confirm, destructive = false }) =>
        client
          .Confirm({ title, body, confirm, destructive })
          .pipe(Effect.orElseSucceed(() => false)),
      copy: (text) => Effect.ignore(client.Copy({ text })),
      open: (url) => Effect.ignore(client.Open({ url })),
    }),
  );
