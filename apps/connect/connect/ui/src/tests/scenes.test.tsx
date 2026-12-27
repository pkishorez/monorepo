import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import type { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import { ConnectUi, ConnectUiView } from '../actor-connect-ui/index.ts';
import { world, worldLayer } from '../world.ts';

vi.hoisted(async () => {
  const { Blob } = await import('node:buffer');
  vi.stubGlobal('Blob', Blob);
});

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
                return Scene.headless(ConnectUi, world, {
                  input: {},
                  layer: worldLayer,
                  screen: {
                    element: document.body,
                    draw: (runtime) =>
                      flushSync(() =>
                        root.render(
                          <Kabuki
                            of={runtime as Runtime<typeof ConnectUi>}
                            view={ConnectUiView}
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
