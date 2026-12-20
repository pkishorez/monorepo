import { Effect, Layer, Queue, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { Runtime } from '@kestack/kabuki';
import { makeKey } from '@kestack/rpc-toolkit/rpc/websocket';
import manifest from '../package.json' with { type: 'json' };
import { about } from './about.ts';
import { metParts, Server } from './actor-server/index.ts';
import { handlersForConnectUi } from './rpc/for-connect-ui/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { askSetup, launcherLayer } from './services/launcher/real/index.ts';
import type { Tunnel } from './services/tunnel/contract/index.ts';

const pace = {
  again: 5_000,
  longest: 5 * 60_000,
};

export interface Given {
  readonly name: string;
  readonly launcher: { readonly url: string; readonly key: string };
  readonly tunnel: (local: string, environment: string) => Layer.Layer<Tunnel>;
}

export const runServer = ({ name, launcher, tunnel }: Given) =>
  Effect.gen(function* () {
    const setup = yield* askSetup(launcher);
    const key = yield* makeKey;
    const server = yield* HttpServer.HttpServer;
    yield* Layer.build(HttpRouter.serve(handlersForConnectUi({ name, key })));
    const local = HttpServer.formatAddress(server.address);
    const services = yield* Layer.build(
      Layer.mergeAll(
        cloudLayer({
          url: setup.cloud,
          token: Redacted.make(setup.token),
          key: Redacted.make(key),
        }),
        launcherLayer(launcher.url),
        tunnel(local, setup.environment),
      ),
    );
    const { changes } = yield* Runtime.scoped(Server, {
      layer: Layer.succeedContext(services),
      input: {
        computerId: setup.computerId,
        name,
        version: manifest.version,
        pace,
      },
    });
    const queue = yield* changes;
    const told = new Set<string>();
    let was = '';
    while (true) {
      const { model, state } = (yield* Queue.take(queue)).root;
      for (const provider of metParts(model).filter(
        ({ name }) => !told.has(name),
      )) {
        told.add(provider.name);
        yield* Effect.log(compatibilityMessage(about.name, provider));
      }
      if (state._tag !== was) yield* Effect.log(`Connect is ${state._tag}`);
      was = state._tag;
    }
  });
