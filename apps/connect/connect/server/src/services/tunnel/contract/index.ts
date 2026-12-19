import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';

export class TunnelFailed extends Data.TaggedError('TunnelFailed')<{
  readonly message: string;
}> {}

export class Tunnel extends Context.Service<
  Tunnel,
  {
    readonly open: Effect.Effect<OpenTunnel, TunnelFailed, Scope.Scope>;
  }
>()('Server/service/Tunnel') {}

export interface OpenTunnel {
  readonly address: string;
  readonly closed: Effect.Effect<string>;
}
