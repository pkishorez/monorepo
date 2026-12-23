import { Effect, Layer } from 'effect';
import type { Rpc } from 'effect/rpc';
import { Socket } from 'effect/socket';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppUi } from '@kestack/connect-sdk/ui';
import type { AppUiDefinition } from '@kestack/connect-sdk/ui';
import { AppFrames } from '../contract/index.ts';

type Drawn = (
  port: MessagePort,
  sockets: Layer.Layer<Socket.WebSocketConstructor>,
) => ReactNode;

export const drawnInPage =
  <Rpcs extends Rpc.Any>(definition: AppUiDefinition<Rpcs>): Drawn =>
  (port, sockets) => (
    <AppUi definition={definition} port={port} sockets={sockets} />
  );

export const inPageAppFramesLayer = (uis: { readonly [id: string]: Drawn }) =>
  Layer.effect(AppFrames)(
    Effect.map(Socket.WebSocketConstructor, (webSocket) => {
      const sockets = Layer.succeed(Socket.WebSocketConstructor)(webSocket);
      return {
        show: ({ id }, into, port) =>
          Effect.gen(function* () {
            const drawn = uis[id];
            if (drawn === undefined)
              return yield* Effect.die(
                new Error(`No UI for ${id} in this page`),
              );
            yield* Effect.acquireRelease(
              Effect.sync(() => {
                const root = createRoot(into, { identifierPrefix: `${id}-` });
                root.render(drawn(port, sockets));
                return root;
              }),
              (root) => Effect.sync(() => root.unmount()),
            );
          }),
      };
    }),
  );
