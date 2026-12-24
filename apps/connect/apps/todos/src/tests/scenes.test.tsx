import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Runtime } from '@kestack/kabuki';
import { Scene } from '@kestack/kabuki/fake';
import { Kabuki } from '@kestack/kabuki/react';
import { Todos, TodosView } from '../ui/actor-todos/index.ts';
import { layer, world } from '../fake.ts';

Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

beforeAll(() =>
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  })),
);

const stage = Effect.suspend(() => {
  const drawn = document.createElement('div');
  document.body.replaceChildren(drawn);
  const root = createRoot(drawn);
  return Scene.headless(Todos, world, {
    input: {},
    layer,
    screen: {
      element: document.body,
      draw: (runtime) =>
        flushSync(() =>
          root.render(
            <Kabuki of={runtime as Runtime<typeof Todos>} view={TodosView} />,
          ),
        ),
    },
  });
});

const afterScene = (id: string, look: Effect.Effect<void>) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const made = yield* stage;
        const { failure } = yield* Scene.play(made, id, { timeout: 4000 });
        expect(failure).toBeNull();
        yield* look;
      }),
    ),
  );

const withText = (text: string) =>
  Array.from(document.querySelectorAll('span')).find(
    (one) => one.textContent === text,
  );

const waitFor = (look: () => void) =>
  Effect.promise(() => vi.waitFor(look, { timeout: 2000 }));

describe('Todos scenes', () => {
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

const LISTED = 'opens-todos-on-two-computers/adds-buy-milk-to-ada-mini';

describe('Todos on the screen', () => {
  it('keeps a todo readable while its Computer is away', () =>
    afterScene(
      `${LISTED}/ada-mini-goes-away`,
      waitFor(() => {
        expect(withText('Buy milk')).toBeDefined();
        expect(withText('Buy milk')?.closest('.opacity-50')).toBeNull();
      }),
    ));

  it('opens what can be done with a todo on a right-click', () =>
    afterScene(
      LISTED,
      Effect.gen(function* () {
        withText('Buy milk')?.dispatchEvent(
          new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
        );
        yield* waitFor(() =>
          expect(document.querySelector('[role="menuitem"]')?.textContent).toBe(
            ' Delete',
          ),
        );
      }),
    ));
});
