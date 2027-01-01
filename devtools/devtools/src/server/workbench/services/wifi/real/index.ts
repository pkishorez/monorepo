import { createServer } from 'node:https';
import { networkInterfaces } from 'node:os';
import { Cause, Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import type { HttpPlatform } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import { FlowSites } from '../../flow-sites/contract/index.js';
import { Wifi, WifiFailed } from '../contract/index.js';
import { certificateIn } from './certificate.js';

const addressOnWifi = () =>
  Object.entries(networkInterfaces())
    .filter(([name]) => /^(en|eth|wl)/.test(name))
    .flatMap(([, found = []]) => found)
    .find(({ family, internal }) => family === 'IPv4' && !internal)?.address ??
  null;

const NO_NETWORK = 'not reachable, as this Mac is on no network';

const codeIn = (error: unknown): unknown =>
  typeof error !== 'object' || error === null
    ? null
    : 'code' in error
      ? error.code
      : codeIn('cause' in error ? error.cause : null);

const whyNot = (cause: Cause.Cause<unknown>, port: number) => {
  const error = Cause.squash(cause);
  switch (codeIn(error)) {
    case 'EADDRINUSE':
      return `not served, as another program uses port ${port}. Stop it, then start DevTools again`;
    case 'ENOENT':
      return 'not served, as it needs openssl, which is not on this computer. Install it, then start DevTools again';
    default:
      return `not served: ${error instanceof Error ? error.message : String(error)}`;
  }
};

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
      const serving = yield* Effect.cached(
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
          Effect.catchCause((cause) =>
            Effect.fail(new WifiFailed({ message: whyNot(cause, port) })),
          ),
        ),
      );
      const address = Effect.gen(function* () {
        yield* serving;
        const host = addressOnWifi();
        return host === null
          ? yield* new WifiFailed({ message: NO_NETWORK })
          : `https://${host}:${port}`;
      });
      yield* Effect.forkScoped(
        Effect.flatMap(sites.list, (built) =>
          built.length === 0 ? Effect.void : Effect.ignore(serving),
        ),
      );
      return Wifi.of({ address });
    }),
  );
