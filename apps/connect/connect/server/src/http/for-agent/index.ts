import { Effect, Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import type { LiveInstance } from '@kestack/kabuki/types';
import { hasKey, sayWhenToolsChange } from '@kestack/connect-contracts/mcp';
import { toolsPath } from '../../actor-server/index.ts';
import type { Server } from '../../actor-server/index.ts';
import { AppKeys } from '../../services/app-keys/contract/index.ts';
import { offeredHere } from '../shared/index.ts';
import { callTool, listTools } from './tools.ts';

const CHAT = new RegExp(`^${toolsPath('([^/?]+)')}`);

const askingChat = Effect.map(
  HttpServerRequest.HttpServerRequest,
  ({ url }) => CHAT.exec(url)?.[1] ?? '',
);

const onlyItsAgent = Layer.unwrap(
  Effect.map(
    AppKeys,
    (keys) =>
      HttpRouter.middleware((answer) =>
        Effect.gen(function* () {
          const key = yield* keys.forChat(yield* askingChat);
          return (yield* hasKey(key))
            ? yield* answer
            : HttpServerResponse.empty({ status: 401 });
        }).pipe(HttpMiddleware.withLoggerDisabled),
      ).layer,
  ),
);

export const toolsForAgent = (server: LiveInstance<typeof Server>) =>
  Layer.fresh(
    McpServer.layerHttp({
      name: 'connect',
      version: '1.0.0',
      path: toolsPath(':chatId'),
      protocols: [
        McpProtocol.v2026_07_28,
        McpProtocol.v2025_11_25,
        McpProtocol.v2025_06_18,
        McpProtocol.v2025_03_26,
      ],
      registrations: Layer.mergeAll(
        McpServer.toolSource({
          list: listTools(server),
          call: (name, args) =>
            Effect.flatMap(askingChat, (chatId) =>
              callTool(server, chatId, name, args),
            ),
          owns: () => true,
        }),
        sayWhenToolsChange(offeredHere(server)),
      ),
    }).pipe(Layer.provide(onlyItsAgent)),
  );
