import { Effect, Queue, Stream } from 'effect';
import { type Insets, zeroInsets } from '@kestack/connect-protocol/frame';

const screenInsets = (): Insets => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const style = getComputedStyle(probe);
  const found = {
    top: parseFloat(style.paddingTop) || 0,
    right: parseFloat(style.paddingRight) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
    left: parseFloat(style.paddingLeft) || 0,
  };
  probe.remove();
  return found;
};

export const insetsOf = (
  screen: Insets,
  frame: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  },
  view: { readonly width: number; readonly height: number },
): Insets | null =>
  frame.right <= frame.left || frame.bottom <= frame.top
    ? null
    : {
        top: Math.max(0, screen.top - frame.top),
        right: Math.max(0, screen.right - (view.width - frame.right)),
        bottom: Math.max(0, screen.bottom - (view.height - frame.bottom)),
        left: Math.max(0, screen.left - frame.left),
      };

const sameInsets = (one: Insets, other: Insets) =>
  one.top === other.top &&
  one.right === other.right &&
  one.bottom === other.bottom &&
  one.left === other.left;

export const insetsStream = (frame: HTMLIFrameElement): Stream.Stream<Insets> =>
  Stream.callback<Insets>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const measure = (fallback: boolean) => {
          if (!frame.isConnected) return;
          const found = insetsOf(
            screenInsets(),
            frame.getBoundingClientRect(),
            { width: innerWidth, height: innerHeight },
          );
          if (found !== null) Queue.offerUnsafe(queue, found);
          else if (fallback) Queue.offerUnsafe(queue, zeroInsets);
        };
        const sizes = new ResizeObserver(() => measure(false));
        const resized = () => measure(false);
        sizes.observe(frame);
        addEventListener('resize', resized);
        measure(true);
        return () => {
          removeEventListener('resize', resized);
          sizes.disconnect();
        };
      }),
      (stop) => Effect.sync(stop),
    ),
  ).pipe(Stream.changesWith(sameInsets));
