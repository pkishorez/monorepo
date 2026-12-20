import { Effect, Layer } from 'effect';
import { Downloads } from '@kestack/cli-platform';
import { Tunnel, TunnelFailed } from '../contract/index.ts';
import { cloudflared } from './cloudflared.ts';
import { quickTunnel } from './quick-tunnel.ts';

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const cloudflareTunnelLayer = (local: string) =>
  Layer.effect(Tunnel)(
    Effect.map(Downloads, (downloads) => ({
      open: cloudflared.pipe(
        Effect.provideService(Downloads, downloads),
        Effect.flatMap((binary) => quickTunnel(binary, local)),
        Effect.mapError(
          (cause) => new TunnelFailed({ message: messageOf(cause) }),
        ),
      ),
    })),
  );

export { localTunnelLayer } from './local.ts';
