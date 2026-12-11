import type * as cf from '@cloudflare/workers-types';
import { Effect } from 'effect';
import { HttpBody, HttpServerResponse } from 'effect/http';
import type {
  HibernatingSocket,
  HibernationState,
  Upgrade,
} from './contract/index.ts';

const wrapSocket = (ws: cf.WebSocket): HibernatingSocket => ({
  ws,
  close: (code, reason) => Effect.sync(() => ws.close(code, reason)),
  serializeAttachment: (value) => ws.serializeAttachment(value),
  deserializeAttachment: <T>() => ws.deserializeAttachment() as T | null,
});

/**
 * Adapter for callers not using alchemy: wraps a raw workerd
 * `DurableObjectState` into the `state`/`upgrade` pair
 * the websocket `server` expects.
 */
export const fromDurableObjectState = (
  state: cf.DurableObjectState,
): { readonly state: HibernationState; readonly upgrade: Upgrade } => ({
  state: {
    getWebSockets: (tag) =>
      Effect.sync(() => state.getWebSockets(tag).map(wrapSocket)),
    setWebSocketAutoResponse: (pair) =>
      Effect.sync(() => state.setWebSocketAutoResponse(pair)),
  },
  upgrade: () =>
    Effect.sync(() => {
      const [client, server] = new (
        globalThis as typeof globalThis & {
          WebSocketPair: new () => [cf.WebSocket, cf.WebSocket];
        }
      ).WebSocketPair();
      state.acceptWebSocket(server);
      const raw = new Response(null, {
        status: 101,
        webSocket: client,
      } as ResponseInit);
      return [
        HttpServerResponse.setBody(
          HttpServerResponse.empty({ status: 101 }),
          HttpBody.raw(raw),
        ),
        wrapSocket(server),
      ] as const;
    }),
});
