import { Effect, Layer, Stream } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpMiddleware, HttpRouter, HttpServerResponse } from 'effect/http';
import type { LiveInstance } from '@kestack/kabuki/types';
import { hasKey, sayWhenToolsChange } from '@kestack/connect-contracts/mcp';
import { toolsPath } from '../../actor-server/index.ts';
import type { Server } from '../../actor-server/index.ts';
import { AppKeys } from '../../services/app-keys/contract/index.ts';
import { offeredHere } from '../shared/index.ts';
import { askingChat } from './asking-chat.ts';
import { ownTools } from './own-tools.ts';
import { callTool, listTools, switchedOff } from './tools.ts';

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

const offeredNow = (server: LiveInstance<typeof Server>) =>
  Stream.zipLatestWith(
    offeredHere(server),
    switchedOff(server),
    (offered, off) => ({ tools: offered.map(({ tool }) => tool), off }),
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
          list: Effect.flatMap(askingChat, (chatId) =>
            listTools(server, chatId),
          ),
          call: (name, args) =>
            Effect.flatMap(askingChat, (chatId) =>
              callTool(server, chatId, name, args),
            ),
          owns: () => true,
        }),
        ownTools(server),
        sayWhenToolsChange(offeredNow(server)),
      ),
    }).pipe(Layer.provide(onlyItsAgent)),
  );
