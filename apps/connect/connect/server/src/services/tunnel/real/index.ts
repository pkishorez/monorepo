import { Effect, Layer } from 'effect';
import { FetchHttpClient, HttpClient } from 'effect/http';
import { Downloads } from '@kestack/cli-platform';
import { Tunnel, TunnelFailed } from '../contract/index.ts';
import { cloudflared } from './cloudflared.ts';
import { askOwner, waitUntilKnown } from './known-name.ts';
import { quickTunnel } from './quick-tunnel.ts';
import { waitUntilDead } from './still-open.ts';

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const cloudflareTunnelLayer = (local: string) =>
  Layer.effect(Tunnel)(
    Effect.gen(function* () {
      const downloads = yield* Downloads;
      const http = yield* HttpClient.HttpClient;
      return {
        open: Effect.gen(function* () {
          const binary = yield* cloudflared;
          const { address, exited } = yield* quickTunnel(binary, local);
          yield* Effect.raceFirst(
            waitUntilKnown(address, yield* askOwner),
            Effect.flatMap(exited, (why) => Effect.fail(new Error(why))),
          );
          return {
            address,
            closed: Effect.race(exited, waitUntilDead(address)).pipe(
              Effect.provideService(HttpClient.HttpClient, http),
            ),
          };
        }).pipe(
          Effect.provideService(Downloads, downloads),
          Effect.mapError(
            (cause) => new TunnelFailed({ message: messageOf(cause) }),
          ),
        ),
      };
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
