import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { forwardPath } from '@kestack/connect-cloud-contract/forward';
import { EVERY_PLUGIN } from '@kestack/connect-cloud-contract/live';
import { AGENTS_PATH, AgentsApi } from './rpc/agents/contract/index.js';
import { CHATS_PATH, ChatsApi } from './rpc/chats/contract/index.js';
import { UPDATE_PATH, UpdateApi } from './rpc/update/contract/index.js';
import type { Agents } from '../services/agents/contract/index.js';
import type { Chats } from '../services/chats/contract/index.js';
import type { Live } from '../services/live/contract/index.js';
import type { Secrets } from '../services/secrets/contract/index.js';
import type { Store } from '../services/store/contract/index.js';
import type { Forwarded } from '../services/server/contract/index.js';
import { agentsHandlers } from './rpc/agents/real/index.js';
import { chatsHandlers } from './rpc/chats/real/index.js';
import { updateHandlers } from './rpc/update/real/index.js';

export const AGENTS_ROUTE = forwardPath(EVERY_PLUGIN, AGENTS_PATH);

export const CHATS_ROUTE = forwardPath(EVERY_PLUGIN, CHATS_PATH);

export const UPDATE_ROUTE = forwardPath(EVERY_PLUGIN, UPDATE_PATH);

const routes = Layer.mergeAll(
  RpcServer.layerHttp({
    group: AgentsApi,
    path: AGENTS_ROUTE as `/${string}`,
    protocol: 'http',
  }).pipe(Layer.provide(agentsHandlers)),
  RpcServer.layerHttp({
    group: ChatsApi,
    path: CHATS_ROUTE as `/${string}`,
    protocol: 'http',
  }).pipe(Layer.provide(chatsHandlers)),
  RpcServer.layerHttp({
    group: UpdateApi,
    path: UPDATE_ROUTE as `/${string}`,
    protocol: 'http',
  }).pipe(Layer.provide(updateHandlers)),
).pipe(Layer.provide(RpcSerialization.layerNdjson));

export const forwarded = Effect.gen(function* () {
  const context = yield* Effect.context<Answered>();
  const app = HttpRouter.toWebHandler(
    routes.pipe(Layer.provide(Layer.succeedContext(context))),
    { disableLogger: true },
  );
  yield* Effect.addFinalizer(() => Effect.promise(() => app.dispose()));
  return ((request: Request) => app.handler(request)) as Forwarded;
});

export type Answered = Agents | Chats | Live | Secrets | Store;
