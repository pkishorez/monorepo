import { Effect, Stream } from 'effect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type Space, spaceStream } from '../real/space.ts';

const view = Object.assign(new EventTarget(), {
  offsetTop: 0,
  height: 852,
  scale: 1,
});

let scrolled = 0;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('visualViewport', view);
  vi.stubGlobal('innerWidth', 393);
  vi.stubGlobal('innerHeight', 852);
  vi.stubGlobal('scrollTo', (_x: number, y: number) => {
    scrolled = y;
  });
  view.height = 852;
  scrolled = 0;
});

afterEach(() => vi.unstubAllGlobals());

const frameAt = (top: () => number) => {
  const frame = document.createElement('iframe');
  document.body.appendChild(frame);
  frame.getBoundingClientRect = () =>
    ({ top: top(), left: 0, right: 393, bottom: top() + 790 }) as DOMRect;
  return frame;
};

const watch = (frame: HTMLIFrameElement, act: () => void) =>
  Effect.scoped(
    Effect.gen(function* () {
      const seen: Array<Space> = [];
      yield* Effect.forkScoped(
        Stream.runForEach(spaceStream(frame), (space) =>
          Effect.sync(() => seen.push(space)),
        ),
      );
      yield* Effect.sleep('5 millis');
      act();
      yield* Effect.sleep('5 millis');
      return seen;
    }),
  ).pipe(Effect.runPromise);

it('keeps the keyboard’s room at the foot of the frame while it is up, and none once it is down', async () => {
  const frame = frameAt(() => 62);
  const seen = await watch(frame, () => {
    view.height = 516;
    view.dispatchEvent(new Event('resize'));
    view.height = 852;
    view.dispatchEvent(new Event('resize'));
  });
  expect(
    seen.map(({ insets, screen }) => [insets.bottom, screen.bottom]),
  ).toEqual([
    [0, 0],
    [336, 336],
    [0, 0],
  ]);
  frame.remove();
});

it('puts back a scroll iOS made to reveal a field, so the frame’s top never moves', async () => {
  let top = 62;
  const frame = frameAt(() => top);
  vi.stubGlobal('scrollY', 0);
  const seen = await watch(frame, () => {
    vi.stubGlobal('scrollY', 218);
    top = -156;
    vi.stubGlobal('scrollTo', () => {
      top = 62;
      scrolled = 0;
    });
    dispatchEvent(new Event('scroll'));
  });
  expect(scrolled).toBe(0);
  expect(top).toBe(62);
  expect(seen.map(({ insets }) => insets.top)).toEqual([0]);
  frame.remove();
});
