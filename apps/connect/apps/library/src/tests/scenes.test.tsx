import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Runtime } from '@kestack/kabuki';
import { Scene } from '@kestack/kabuki/fake';
import { Kabuki } from '@kestack/kabuki/react';
import { Library, LibraryView } from '../ui/actor-library/index.ts';
import { layer, world } from '../fake.ts';

Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.scrollBy ??= () => {};

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  URL.createObjectURL = () => 'blob:kept';
  URL.revokeObjectURL = () => {};
  HTMLMediaElement.prototype.load = () => {};
  HTMLMediaElement.prototype.pause = () => {};
  HTMLMediaElement.prototype.play = () => Promise.resolve();
});

const stage = Effect.suspend(() => {
  const drawn = document.createElement('div');
  document.body.replaceChildren(drawn);
  const root = createRoot(drawn);
  return Scene.headless(Library, world, {
    input: {},
    layer,
    screen: {
      element: document.body,
      draw: (runtime) =>
        flushSync(() =>
          root.render(
            <Kabuki
              of={runtime as Runtime<typeof Library>}
              view={LibraryView}
            />,
          ),
        ),
    },
  });
});

describe('Library scenes', () => {
  for (const { id } of Scene.list(world))
    it(
      id,
      async () => {
        const { failure } = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(stage, (made) =>
              Scene.play(made, id, { timeout: 4000 }),
            ),
          ),
        );
        expect(
          failure && { ...failure, screen: document.body.textContent },
        ).toBeNull();
      },
      20_000,
    );
});
