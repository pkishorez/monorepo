import { Effect, Layer, Queue, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import type { Accounts } from '@kestack/ai-toolkit/accounts';
import type { Downloads, Folder, Processes } from '@kestack/cli-platform';
import type { Setup } from '@kestack/connect-contracts/launcher/for-connect-server';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { connectRuntime } from '@kestack/devtools-kabuki/program';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { makeKey } from '@kestack/rpc-toolkit/rpc/websocket';
import { about } from './about.ts';
import { metParts, Server } from './actor-server/index.ts';
import { toolsForAgent } from './http/for-agent/index.ts';
import { toolsForAi } from './http/for-ai/index.ts';
import { forwardingForAppUi } from './http/for-app-ui/index.ts';
import {
  filesForConnectUi,
  uiOfLocalApps,
} from './http/for-connect-ui/index.ts';
import { handlersForAppServer } from './rpc/for-app-server/index.ts';
import { handlersForConnectUi } from './rpc/for-connect-ui/index.ts';
import { appFilesLayer } from './services/app-files/real/index.ts';
import { secretAppKeysLayer } from './services/app-keys/real/index.ts';
import { appToolsLayer } from './services/app-tools/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { askSetup, launcherLayer } from './services/launcher/real/index.ts';
import type { AssistantData } from './services/assistant-data/contract/index.ts';
import type { Folders } from './services/folders/contract/index.ts';
import type { Forwarding } from './services/forwarding/contract/index.ts';
import type { LocalApps } from './services/local-apps/contract/index.ts';
import type { ShownFiles } from './services/shown-files/contract/index.ts';
import type { Tunnel } from './services/tunnel/contract/index.ts';
import type { UploadFiles } from './services/upload-files/contract/index.ts';

const pace = {
  again: 5_000,
  longest: 5 * 60_000,
};

export interface Given {
  readonly launcher: { readonly url: string; readonly key: string };
  readonly tunnel: (local: string, setup: Setup) => Layer.Layer<Tunnel>;
  readonly computer: (
    setup: Setup,
  ) => Layer.Layer<
    | AssistantData
    | Accounts
    | Downloads
    | Folder
    | Folders
    | Forwarding
    | LocalApps
    | Processes
    | ShownFiles
    | UploadFiles
  >;
}

export const routesFor = ({
  key,
  server,
}: {
  readonly key: string;
  readonly server: LiveInstance<typeof Server>;
}) =>
  Layer.mergeAll(
    handlersForConnectUi({ key, server }),
    handlersForAppServer(server),
    forwardingForAppUi(server),
    uiOfLocalApps(server),
    filesForConnectUi,
    toolsForAi({ key, server }),
    toolsForAgent(server),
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
        appToolsLayer.pipe(
          Layer.provideMerge(appFilesLayer(setup.userFolder)),
          Layer.provideMerge(secretAppKeysLayer(Redacted.make(appSecret))),
          Layer.provideMerge(computer(setup)),
        ),
      ),
    );
    const runtime = yield* Runtime.scoped(Server, {
      layer: Layer.succeedContext(services),
      input: {
        computerId: setup.computerId,
        sha256: setup.serverSha256,
        connect: local,
        pace,
      },
    });
    yield* connectRuntime(runtime, { name: 'connect-server' });
    yield* Layer.build(
      HttpRouter.serve(routesFor({ key, server: runtime.root })).pipe(
        Layer.provide(Layer.succeedContext(services)),
      ),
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
