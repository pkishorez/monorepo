import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { OpenTunnel } from '../shared/index.js';

export class TunnelFailed extends Data.TaggedError('TunnelFailed')<{
  readonly message: string;
}> {}

export class Tunnel extends Context.Service<Tunnel, TunnelCalls>()(
  'Devtools/server/Tunnel',
) {}

export interface TunnelCalls {
  readonly now: Effect.Effect<OpenTunnel | null>;
  readonly open: Effect.Effect<OpenTunnel, TunnelFailed>;
  readonly close: Effect.Effect<void>;
}
