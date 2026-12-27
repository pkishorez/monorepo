import { Effect, Layer, Scheduler } from 'effect';
import type { Rpc } from 'effect/rpc';
import { Socket } from 'effect/socket';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppUi } from '@kestack/connect-sdk/ui';
import type { AppUiDefinition } from '@kestack/connect-sdk/ui';
import { AppFrames } from '@kestack/connect-ui';
import { Notes } from './notes.tsx';

type Drawn = (
  port: MessagePort,
  world: Layer.Layer<Socket.WebSocketConstructor>,
  page: HTMLElement,
) => ReactNode;

export const drawnInPage =
  <Rpcs extends Rpc.Any>(definition: AppUiDefinition<Rpcs>): Drawn =>
  (port, world, page) => (
    <AppUi definition={definition} port={port} sockets={world} page={page} />
  );

export const drawNotes: Drawn = (port, world) => (
  <Notes port={port} world={world} />
);

export const inPageAppFramesLayer = (uis: { readonly [id: string]: Drawn }) =>
  Layer.effect(AppFrames)(
    Effect.gen(function* () {
      const world = Layer.mergeAll(
        Layer.succeed(Socket.WebSocketConstructor)(
          yield* Socket.WebSocketConstructor,
        ),
        Layer.succeed(Scheduler.Scheduler)(yield* Scheduler.Scheduler),
      );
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
                root.render(
                  <div className="h-full bg-background">
                    {drawn(port, world, into)}
                  </div>,
                );
                return root;
              }),
              (root) => Effect.sync(() => root.unmount()),
            );
          }),
      };
    }),
  );
