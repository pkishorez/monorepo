import { createServer } from 'node:https';
import { networkInterfaces } from 'node:os';
import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import type { HttpPlatform } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import { FlowSites } from '../../flow-sites/contract/index.js';
import { Wifi } from '../contract/index.js';
import { certificateIn } from './certificate.js';

const addressOnWifi = () =>
  Object.entries(networkInterfaces())
    .filter(([name]) => /^(en|eth|wl)/.test(name))
    .flatMap(([, found = []]) => found)
    .find(({ family, internal }) => family === 'IPv4' && !internal)?.address ??
  null;

export const wifiLayer = ({
  port,
  dataFolder,
  routes,
}: {
  readonly port: number;
  readonly dataFolder: string;
  readonly routes: Layer.Layer<
    never,
    never,
    | FlowSites
    | HttpRouter.HttpRouter
    | HttpRouter.Request<'Requires', HttpPlatform.HttpPlatform>
  >;
}) =>
  Layer.effect(Wifi)(
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const sites = yield* FlowSites;
      const isServing = yield* Effect.cached(
        Layer.buildWithScope(
          Layer.fresh(
            HttpRouter.serve(
              Layer.fresh(routes).pipe(
                Layer.provide(Layer.succeed(FlowSites)(sites)),
              ),
              { disableLogger: true, disableListenLog: true },
            ).pipe(
              Layer.provide(
                Layer.unwrap(
                  Effect.sync(() => {
                    const certificate = certificateIn(dataFolder);
                    return NodeHttpServer.layer(
                      () => createServer(certificate),
                      {
                        host: '0.0.0.0',
                        port,
                        disablePreemptiveShutdown: true,
                      },
                    );
                  }),
                ),
              ),
            ),
          ),
          scope,
        ).pipe(
          Effect.as(true),
          Effect.catchCause(() => Effect.succeed(false)),
        ),
      );
      const address = Effect.gen(function* () {
        const host = addressOnWifi();
        return host !== null && (yield* isServing)
          ? `https://${host}:${port}`
          : null;
      });
      yield* Effect.forkScoped(
        Effect.flatMap(sites.list, (built) =>
          built.length === 0 ? Effect.void : Effect.asVoid(address),
        ),
      );
      return Wifi.of({ address });
    }),
  );
