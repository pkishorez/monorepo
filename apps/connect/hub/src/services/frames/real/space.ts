import { Effect, Queue, Stream } from 'effect';
import { type Insets, zeroInsets } from '@kestack/connect-protocol/frame';

export type Space = { readonly insets: Insets; readonly screen: Insets };

type Box = {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
};

const COVERS = '[data-covers-frames]';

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
  frame: Box,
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

export const roomOf = (
  edges: Insets,
  frame: Box,
  covers: ReadonlyArray<Box>,
): Insets => ({
  ...edges,
  bottom: covers.reduce(
    (most, cover) =>
      cover.left < frame.right &&
      cover.right > frame.left &&
      cover.top > frame.top &&
      cover.top < frame.bottom &&
      cover.bottom >= frame.bottom
        ? Math.max(most, frame.bottom - cover.top)
        : most,
    edges.bottom,
  ),
});

type View = {
  readonly offsetTop: number;
  readonly height: number;
  readonly scale: number;
};

const SEEN = 1;

export const keyboardOf = (
  view: View | null,
  page: { readonly width: number; readonly height: number },
): Box | null => {
  if (view === null || Math.abs(view.scale - 1) > 0.01) return null;
  const top = view.offsetTop + view.height;
  return page.height - top > SEEN
    ? { top, right: page.width, bottom: page.height, left: 0 }
    : null;
};

const restingBox = (element: Element): Box => {
  const box = element.getBoundingClientRect();
  const [, y = '0'] = getComputedStyle(element).translate.split(' ');
  const moved = parseFloat(y) || 0;
  return {
    top: box.top - moved,
    right: box.right,
    bottom: box.bottom - moved,
    left: box.left,
  };
};

const sameInsets = (one: Insets, other: Insets) =>
  one.top === other.top &&
  one.right === other.right &&
  one.bottom === other.bottom &&
  one.left === other.left;

const sameSpace = (one: Space, other: Space) =>
  sameInsets(one.insets, other.insets) && sameInsets(one.screen, other.screen);

const zeroSpace: Space = { insets: zeroInsets, screen: zeroInsets };

export const spaceStream = (frame: HTMLIFrameElement): Stream.Stream<Space> =>
  Stream.callback<Space>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const view = globalThis.visualViewport ?? null;
        const sizes = new ResizeObserver(() => measure(false));
        const watched = new Set<Element>();
        const coversNow = () => {
          const covers = [...document.querySelectorAll(COVERS)];
          for (const cover of covers)
            if (!watched.has(cover)) {
              watched.add(cover);
              sizes.observe(cover);
            }
          return covers;
        };
        function measure(fallback: boolean) {
          if (!frame.isConnected) return;
          const box = frame.getBoundingClientRect();
          const page = { width: innerWidth, height: innerHeight };
          const screen = insetsOf(screenInsets(), box, page);
          const keyboard = keyboardOf(view, page);
          const typing = keyboard === null ? [] : [keyboard];
          if (screen !== null)
            Queue.offerUnsafe(queue, {
              insets: roomOf(screen, box, [
                ...coversNow().map(restingBox),
                ...typing,
              ]),
              screen: roomOf(screen, box, typing),
            });
          else if (fallback) Queue.offerUnsafe(queue, zeroSpace);
        }
        const resized = () => measure(false);
        const scrolled = () => {
          if (scrollX !== 0 || scrollY !== 0) scrollTo(0, 0);
          measure(false);
        };
        sizes.observe(frame);
        addEventListener('resize', resized);
        addEventListener('scroll', scrolled);
        view?.addEventListener('resize', resized);
        view?.addEventListener('scroll', resized);
        measure(true);
        return () => {
          removeEventListener('resize', resized);
          removeEventListener('scroll', scrolled);
          view?.removeEventListener('resize', resized);
          view?.removeEventListener('scroll', resized);
          sizes.disconnect();
        };
      }),
      (stop) => Effect.sync(stop),
    ),
  ).pipe(Stream.changesWith(sameSpace));
