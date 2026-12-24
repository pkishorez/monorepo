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

const LISTED = 'opens-the-library-on-two-computers/adds-a-video-to-ada-mini';

const press = (key: string) =>
  document
    .querySelector('ol button')
    ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('the Library on the screen', () => {
  it('dims only the picture of a video that cannot play', () =>
    afterScene(
      `${LISTED}/ada-mini-goes-away`,
      waitFor(() => {
        expect(document.querySelector('.opacity-50')).not.toBeNull();
        expect(withText('Keeping bees')?.closest('.opacity-50')).toBeNull();
      }),
    ));

  it('opens what can be done with a video on a right-click', () =>
    afterScene(
      LISTED,
      Effect.gen(function* () {
        withText('Keeping bees')?.dispatchEvent(
          new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
        );
        yield* waitFor(() =>
          expect(document.querySelector('[role="menuitem"]')?.textContent).toBe(
            ' Delete',
          ),
        );
      }),
    ));

  it('stops following the transcript when it is scrolled by the keys', () =>
    afterScene(
      `${LISTED}/opens-it/reads-the-transcript`,
      Effect.gen(function* () {
        const hasLeft = () =>
          document.body.textContent?.includes('Back to what is playing');
        press('Tab');
        yield* Effect.sleep('50 millis');
        expect(hasLeft()).toBe(false);
        press('PageDown');
        yield* waitFor(() => expect(hasLeft()).toBe(true));
      }),
    ));
});
