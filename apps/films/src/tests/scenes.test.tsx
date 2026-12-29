import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import type { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import { App, AppView } from '../actor-app/index.ts';
import { world } from '../world.ts';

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

describe('Films scenes', () => {
  for (const { id } of Scene.list(world))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(
              Effect.suspend(() => {
                const root = createRoot(element());
                return Scene.headless(App, world, {
                  input: {},
                  layer: world.layer,
                  screen: {
                    element: document.body,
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
              (stage) => Scene.play(stage, id, { timeout: 4000 }),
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
