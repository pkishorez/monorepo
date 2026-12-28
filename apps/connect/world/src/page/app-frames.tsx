import { Effect, Layer, Scheduler } from 'effect';
import { Socket } from 'effect/socket';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppUi } from '@kestack/connect-sdk/ui';
import type { AppUiDefinition } from '@kestack/connect-sdk/ui';
import { AppFrames } from '@kestack/connect-ui';
import { Habits } from './habits.tsx';
import { Notes } from './notes.tsx';

type Drawn = (
  port: MessagePort,
  world: Layer.Layer<Socket.WebSocketConstructor>,
  page: HTMLElement,
  code: string,
) => ReactNode;

export const drawnInPage =
  (definition: AppUiDefinition): Drawn =>
  (port, world, page) => (
    <AppUi definition={definition} port={port} sockets={world} page={page} />
  );

export const drawNotes: Drawn = (port, world) => (
  <Notes port={port} world={world} />
);

export const drawHabits: Drawn = (port, world, _, code) => (
  <Habits code={code} port={port} world={world} />
);

export const inPageAppFramesLayer = ({
  official,
  local,
}: {
  readonly official: { readonly [id: string]: Drawn };
  readonly local: Drawn;
}) =>
  Layer.effect(AppFrames)(
    Effect.gen(function* () {
      const world = Layer.mergeAll(
        Layer.succeed(Socket.WebSocketConstructor)(
          yield* Socket.WebSocketConstructor,
        ),
        Layer.succeed(Scheduler.Scheduler)(yield* Scheduler.Scheduler),
      );
      return {
        show: ({ id, code }, into, port) =>
          Effect.gen(function* () {
            const drawn = official[id] ?? local;
            const text = yield* Effect.promise(() => code.text());
            yield* Effect.acquireRelease(
              Effect.sync(() => {
                const root = createRoot(into, { identifierPrefix: `${id}-` });
                root.render(
                  <div className="h-full bg-background">
                    {drawn(port, world, into, text)}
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
