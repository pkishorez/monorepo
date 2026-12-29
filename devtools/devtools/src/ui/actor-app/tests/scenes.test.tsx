import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect, Layer } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import type { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { replicaLayer } from '../../replica/index.js';
import { workbenchLayer } from '../../workbench/replica/index.js';
import { Routed } from '../../routed.js';
import { world } from '../../world.js';

vi.mock('../../styles.css', () => ({}));

const layer = Layer.merge(replicaLayer, workbenchLayer).pipe(
  Layer.provideMerge(world.layer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const scenes = Scene.list(world);

const lastScenes = scenes.filter(
  ({ id }) => !scenes.some(({ parent }) => parent === id),
);

Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

beforeAll(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe('DevTools scenes', () => {
  for (const { id } of lastScenes)
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(
              Effect.suspend(() => {
                const screen = document.createElement('div');
                document.body.replaceChildren(screen);
                const root = createRoot(screen);
                return Scene.headless(Routed, world, {
                  url: '/',
                  layer,
                  screen: {
                    element: document.body,
                    draw: (runtime) =>
                      flushSync(() =>
                        root.render(
                          <Kabuki
                            of={runtime as Runtime<typeof Routed>}
                            view={Routed}
                          />,
                        ),
                      ),
                  },
                });
              }),
              (stage) => Scene.play(stage, id, { timeout: 3000 }),
            ),
          ),
        );
        expect(
          report.failure === null
            ? null
            : { ...report.failure, screen: document.body.textContent },
        ).toBeNull();
      },
      20_000,
    );
});
