import { Effect, Equal, Layer, Queue, Stream } from 'effect';
import { ScreenEdges } from '../contract/index.ts';
import type { SafeArea } from '../contract/index.ts';
import { covered } from './covered.ts';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

const probe = Effect.acquireRelease(
  Effect.sync(() => {
    const element = document.createElement('div');
    element.ariaHidden = 'true';
    element.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;${SIDES.map((side) => `padding-${side}:var(--safe-${side}, env(safe-area-inset-${side}))`).join(';')}`;
    document.body.append(element);
    return element;
  }),
  (element) => Effect.sync(() => element.remove()),
);

const edgesNow = (probed: HTMLElement): SafeArea => {
  const style = getComputedStyle(probed);
  return {
    top: Number.parseFloat(style.paddingTop) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
    bottom: Number.parseFloat(style.paddingBottom) || 0,
    left: Number.parseFloat(style.paddingLeft) || 0,
  };
};

export const deviceScreenEdgesLayer = Layer.succeed(ScreenEdges)({
  covering: (element) =>
    Stream.callback<SafeArea>((queue) =>
      Effect.gen(function* () {
        const probed = yield* probe;
        const look = () => {
          const box = element.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) return;
          Queue.offerUnsafe(
            queue,
            covered(edgesNow(probed), box, {
              width: innerWidth,
              height: innerHeight,
            }),
          );
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const observer = new ResizeObserver(look);
            observer.observe(element);
            observer.observe(probed, { box: 'border-box' });
            addEventListener('resize', look);
            return observer;
          }),
          (observer) =>
            Effect.sync(() => {
              observer.disconnect();
              removeEventListener('resize', look);
            }),
        );
      }),
    ).pipe(Stream.changesWith((was, now) => Equal.equals(was, now))),
});

export { covered };
