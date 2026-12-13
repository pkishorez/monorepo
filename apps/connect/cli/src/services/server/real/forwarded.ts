import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { forwardPath } from '@kestack/connect-protocol/forward';
import { EVERY_PLUGIN } from '@kestack/connect-protocol/live';
import {
  AGENTS_PATH,
  AgentsApi,
} from '../../../server/rpc/agents/contract/index.js';
import {
  CHATS_PATH,
  ChatsApi,
} from '../../../server/rpc/chats/contract/index.js';
import type { Agents } from '../../agents/contract/index.js';
import type { Chats } from '../../chats/contract/index.js';
import type { Live } from '../../live/contract/index.js';
import type { Secrets } from '../../secrets/contract/index.js';
import type { Store } from '../../store/contract/index.js';
import { agentsHandlers } from './agents.js';
import { chatsHandlers } from './chats.js';

export type Answered = Agents | Chats | Live | Secrets | Store;

export type Forwarded = (request: Request) => Promise<Response>;

export const AGENTS_ROUTE = forwardPath(EVERY_PLUGIN, AGENTS_PATH);

export const CHATS_ROUTE = forwardPath(EVERY_PLUGIN, CHATS_PATH);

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
