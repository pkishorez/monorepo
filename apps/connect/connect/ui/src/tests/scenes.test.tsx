import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import type { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { App, AppView } from '../actor-app/index.ts';
import { replicaLayer } from '../replica/index.ts';
import { world, worldLayer } from '../world.ts';

const layer = replicaLayer.pipe(
  Layer.provideMerge(worldLayer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const element = () => {
  const drawn = document.createElement('div');
  document.body.replaceChildren(drawn);
  return drawn;
};

describe('Connect scenes', () => {
  for (const { id } of Scene.list(world))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Effect.suspend(() => {
              const screen = element();
              const root = createRoot(screen);
              return Scene.headless(App, world, {
                input: {},
                layer,
                screen: {
                  element: screen,
                  draw: (runtime) =>
                    flushSync(() =>
                      root.render(
                        <Kabuki
                          of={runtime as Runtime<typeof App>}
                          view={AppView}
                        />,
                      ),
                    ),
                },
              });
            }),
            (stage) => Scene.play(stage, id),
          ),
        ),
      );
      expect(
        report.failure === null
          ? null
          : { ...report.failure, screen: document.body.textContent },
      ).toBeNull();
    });
});
