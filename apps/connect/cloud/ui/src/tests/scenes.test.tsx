import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect, Layer } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import type { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { CloudUi, CloudUiView } from '../actor-cloud-ui/index.ts';
import { replicaLayer } from '../replica/index.ts';
import { world, worldLayer } from '../world.ts';

vi.hoisted(async () => {
  const { Blob } = await import('node:buffer');
  vi.stubGlobal('Blob', Blob);
});

const layer = replicaLayer.pipe(
  Layer.provideMerge(worldLayer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const element = () => {
  const drawn = document.createElement('div');
  document.body.replaceChildren(drawn);
  return drawn;
};

Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

beforeAll(() =>
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  })),
);

describe('Connect scenes', () => {
  for (const { id } of Scene.list(world))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(
              Effect.suspend(() => {
                const screen = element();
                const root = createRoot(screen);
                return Scene.headless(CloudUi, world, {
                  input: {},
                  layer,
                  screen: {
                    element: document.body,
                    draw: (runtime) =>
                      flushSync(() =>
                        root.render(
                          <Kabuki
                            of={runtime as Runtime<typeof CloudUi>}
                            view={CloudUiView}
                          />,
                        ),
                      ),
                  },
                });
              }),
              (stage) => Scene.play(stage, id, { timeout: 8000 }),
            ),
          ),
        );
        expect(
          report.failure === null
            ? null
            : { ...report.failure, screen: document.body.textContent },
        ).toBeNull();
      },
      40_000,
    );
});
