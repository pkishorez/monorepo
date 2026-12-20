import { Effect, Layer } from 'effect';
import { Tunnel } from '../contract/index.ts';

export const localTunnelLayer = (local: string) =>
  Layer.succeed(Tunnel)({
    open: Effect.succeed({ address: local, closed: Effect.never }),
  });
