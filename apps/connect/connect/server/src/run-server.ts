import { Effect, Layer, Queue, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import type { Downloads, Folder, Processes } from '@kestack/cli-platform';
import type { Setup } from '@kestack/connect-contracts/launcher/for-connect-server';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { connectRuntime } from '@kestack/devtools-kabuki/program';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { makeKey } from '@kestack/rpc-toolkit/rpc/websocket';
import manifest from '../package.json' with { type: 'json' };
import { about } from './about.ts';
import { metParts, Server } from './actor-server/index.ts';
import { forwardingForAppUi } from './http/for-app-ui/index.ts';
import { handlersForAppServer } from './rpc/for-app-server/index.ts';
import { handlersForCloudUi } from './rpc/for-cloud-ui/index.ts';
import { appFilesLayer } from './services/app-files/real/index.ts';
import { secretAppKeysLayer } from './services/app-keys/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { askSetup, launcherLayer } from './services/launcher/real/index.ts';
import type { Forwarding } from './services/forwarding/contract/index.ts';
import type { Tunnel } from './services/tunnel/contract/index.ts';

const pace = {
  again: 5_000,
  longest: 5 * 60_000,
};

export interface Given {
  readonly launcher: { readonly url: string; readonly key: string };
  readonly tunnel: (local: string, setup: Setup) => Layer.Layer<Tunnel>;
  readonly computer: (
    setup: Setup,
  ) => Layer.Layer<Folder | Downloads | Processes | Forwarding>;
}

export const routesFor = ({
  name,
  key,
  server,
}: {
  readonly name: string;
  readonly key: string;
  readonly server: LiveInstance<typeof Server>;
}) =>
  Layer.mergeAll(
    handlersForCloudUi({ name, key, server }),
    handlersForAppServer(server),
    forwardingForAppUi(server),
  );

export const runServer = ({ launcher, tunnel, computer }: Given) =>
  Effect.gen(function* () {
    const setup = yield* askSetup(launcher);
    const key = yield* makeKey;
    const appSecret = yield* makeKey;
    const server = yield* HttpServer.HttpServer;
    const local = HttpServer.formatAddress(server.address);
    const services = yield* Layer.build(
      Layer.mergeAll(
        cloudLayer({
          url: setup.cloud,
          token: Redacted.make(setup.token),
          key: Redacted.make(key),
        }),
        launcherLayer(launcher.url),
        tunnel(local, setup),
        secretAppKeysLayer(Redacted.make(appSecret)),
        Layer.provideMerge(appFilesLayer(setup.userFolder), computer(setup)),
      ),
    );
    const runtime = yield* Runtime.scoped(Server, {
      layer: Layer.succeedContext(services),
      input: {
        computerId: setup.computerId,
        version: manifest.version,
        connect: local,
        pace,
      },
    });
    yield* connectRuntime(runtime, { name: 'connect-server' });
    yield* Layer.build(
      HttpRouter.serve(
        routesFor({ name: setup.name, key, server: runtime.root }),
      ).pipe(Layer.provide(Layer.succeedContext(services))),
    );
    const queue = yield* runtime.changes;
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
