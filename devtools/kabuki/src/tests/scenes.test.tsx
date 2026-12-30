import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect, Layer } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { FakeWorld, Scene } from '@kestack/kabuki/fake';
import type { Runtime } from '@kestack/kabuki';
import { Kabuki } from '@kestack/kabuki/react';
import { Overlay, OverlayView, PLACE, WIDTH } from '../actor-overlay/index.ts';
import { scenes } from '../actor-overlay/scenes/index.ts';
import { session } from '../services/kabuki-session/fake/index.ts';
import { Page } from '../services/page/contract/index.ts';

const world = FakeWorld.make([session], { scenes });

const page = Layer.succeed(Page)({ keep: () => Effect.void });

const INPUT = {
  shown: 'Open',
  width: WIDTH,
  button: PLACE,
  speed: 1,
  shortcut: 'ctrl+/',
} as const;

Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};
Object.assign(HTMLElement.prototype, {
  showPopover(this: HTMLElement) {
    this.style.display = 'block';
  },
  hidePopover() {},
});

beforeAll(() => {
  MotionGlobalConfig.instantAnimations = true;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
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
  for (const { id } of Scene.list(world))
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
                return Scene.headless(Overlay, world, {
                  input: INPUT,
                  layer: page,
                  screen: {
                    element: document.body,
                    draw: (runtime) =>
                      flushSync(() =>
                        root.render(
                          <Kabuki
                            of={runtime as Runtime<typeof Overlay>}
                            view={OverlayView}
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
