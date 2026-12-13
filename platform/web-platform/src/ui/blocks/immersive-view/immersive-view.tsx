import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { GestureZone, useSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { EASINGS, SPRING, cn } from '../../foundations/index.ts';

const EASE_OUT = `cubic-bezier(${EASINGS[0].curve.join(', ')})`;

const HERO_FLIGHT = {
  type: 'spring',
  visualDuration: 0.38,
  bounce: 0,
} as const;
const HERO_RETURN = { type: 'spring', visualDuration: 0.3, bounce: 0 } as const;

const Drag = createContext<{
  offset: MotionValue<number>;
  close: () => void;
} | null>(null);

type Flight = {
  readonly ref: RefObject<HTMLDivElement | null>;
  readonly x: MotionValue<number>;
  readonly y: MotionValue<number>;
  readonly scale: MotionValue<number>;
  readonly radius: MotionValue<number>;
};

const Hero = createContext<Flight | null>(null);

/** Only touches starting inside this region may dismiss the viewer. */
export function DismissRegion({ children }: { readonly children: ReactNode }) {
  return (
    <GestureZone>
      <Tracking>{children}</Tracking>
    </GestureZone>
  );
}

function Tracking({ children }: { readonly children: ReactNode }) {
  const drag = useContext(Drag);
  const swipe = useSwipe({
    direction: 'down',
    reversal: 24,
    onCommit: () => drag?.close(),
    onCancel: () => {
      if (drag) void animate(drag.offset, 0, SPRING);
    },
  });
  useMotionValueEvent(swipe.offset, 'change', (value) =>
    drag?.offset.set(value),
  );
  return children;
}

/**
 * The one thing that grows out of the trigger, such as the video a thumbnail stood for.
 *
 * Give it the trigger's shape (a 16:9 box for a 16:9 thumbnail) so it
 * scales without stretching. Everything else in the view fades in around it.
 */
export function ImmersiveHero({
  className,
  children,
}: {
  /** Its size and place in the view. */
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const flight = useContext(Hero);
  return (
    <motion.div
      ref={flight?.ref ?? null}
      data-immersive-hero=""
      className={cn('relative overflow-hidden', className)}
      style={
        flight
          ? {
              x: flight.x,
              y: flight.y,
              scale: flight.scale,
              borderRadius: flight.radius,
              transformOrigin: '0 0',
            }
          : {}
      }
    >
      {children}
    </motion.div>
  );
}

function siblingsUpTo(root: HTMLElement, hero: HTMLElement) {
  const list: HTMLElement[] = [];
  let node: HTMLElement = hero;
  while (node !== root && node.parentElement) {
    for (const sibling of Array.from(node.parentElement.children)) {
      if (sibling !== node && sibling instanceof HTMLElement)
        list.push(sibling);
    }
    node = node.parentElement;
  }
  return list;
}

/** Leave the trigger mounted so focus and motion can return to it. */
export function ImmersiveView({
  source,
  title,
  onClose,
  children,
}: {
  /** What it opens from: the thumbnail an `ImmersiveHero` grows out of, or the trigger. */
  readonly source: HTMLElement;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: (close: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const reduced = useReducedMotion();
  const offset = useMotionValue(0);
  const shrink = useTransform(offset, [0, 350], [1, 0.85]);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const radius = useMotionValue(0);

  function heroAtSource() {
    const element = hero.current;
    if (reduced || !element || !source.isConnected) return null;
    const from = source.getBoundingClientRect();
    if (!from.width || !from.height) return null;
    const k = shrink.get();
    const now = element.getBoundingClientRect();
    const left = now.left - k * x.get();
    const top = now.top - k * y.get();
    const width = now.width / scale.get();
    if (!width) return null;
    const s = from.width / width;
    const r = parseFloat(getComputedStyle(source).borderTopLeftRadius) || 0;
    return {
      x: (from.left - left) / k,
      y: (from.top - top) / k,
      scale: s,
      radius: r / (s * k),
    };
  }

  function zoomFrom() {
    const rect = source.getBoundingClientRect();
    return reduced || !source.isConnected || !rect.width
      ? { opacity: 0 }
      : {
          x: rect.left + rect.width / 2 - window.innerWidth / 2,
          y: rect.top + rect.height / 2 - window.innerHeight / 2,
          scale: Math.min(
            1,
            rect.width / window.innerWidth,
            rect.height / window.innerHeight,
          ),
          opacity: 0,
        };
  }

  useLayoutEffect(() => {
    const element = dialog.current!;
    const root = element.ownerDocument.documentElement;
    const previous = root.style.overflow;
    element.showModal();
    root.style.overflow = 'hidden';
    const start = heroAtSource();
    if (start && content.current && backdrop.current && hero.current) {
      const rest = siblingsUpTo(content.current, hero.current);
      source.style.visibility = 'hidden';
      x.set(start.x);
      y.set(start.y);
      scale.set(start.scale);
      radius.set(start.radius);
      void animate(x, 0, HERO_FLIGHT);
      void animate(y, 0, HERO_FLIGHT);
      void animate(scale, 1, HERO_FLIGHT);
      void animate(radius, 0, HERO_FLIGHT);
      backdrop.current.animate?.([{ opacity: 0 }, { opacity: 1 }], {
        duration: 250,
        easing: EASE_OUT,
        fill: 'backwards',
      });
      for (const node of rest)
        node.animate?.(
          [
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 300, delay: 80, easing: EASE_OUT, fill: 'backwards' },
        );
    } else if (page.current) {
      const from = zoomFrom();
      page.current.style.opacity = '0';
      void animate(
        page.current,
        'x' in from
          ? {
              x: [from.x, 0],
              y: [from.y, 0],
              scale: [from.scale, 1],
              opacity: [0, 1],
            }
          : { opacity: [0, 1] },
        reduced ? { duration: 0.12 } : SPRING,
      );
    }
    return () => {
      root.style.overflow = previous;
      source.style.visibility = '';
      element.close();
    };
  }, []);

  function close() {
    if (closing.current) return;
    closing.current = true;
    const end = heroAtSource();
    if (end && content.current && backdrop.current && hero.current) {
      for (const node of siblingsUpTo(content.current, hero.current))
        node.animate?.([{ opacity: 0 }], {
          duration: 120,
          easing: EASE_OUT,
          fill: 'forwards',
        });
      backdrop.current.animate?.([{ opacity: 0 }], {
        duration: 200,
        easing: EASE_OUT,
        fill: 'forwards',
      });
      void animate(x, end.x, HERO_RETURN);
      void animate(y, end.y, HERO_RETURN);
      void animate(radius, end.radius, HERO_RETURN);
      void animate(scale, end.scale, HERO_RETURN).then(onClose);
      return;
    }
    if (!page.current) return onClose();
    void animate(
      page.current,
      zoomFrom(),
      reduced ? { duration: 0.12 } : SPRING,
    ).then(onClose);
  }

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-foreground backdrop:bg-transparent"
    >
      <div ref={page} className="size-full">
        <motion.div
          style={{
            paddingBlock:
              'env(safe-area-inset-top) env(safe-area-inset-bottom)',
            ...(reduced ? {} : { y: offset, scale: shrink }),
          }}
          className="relative flex size-full flex-col overflow-hidden"
        >
          <div
            ref={backdrop}
            aria-hidden
            className="absolute inset-0 bg-background"
          />
          <Drag.Provider value={{ offset, close }}>
            <Hero.Provider value={{ ref: hero, x, y, scale, radius }}>
              <div
                ref={content}
                className="relative flex min-h-0 flex-1 flex-col"
              >
                {children(close)}
              </div>
            </Hero.Provider>
          </Drag.Provider>
        </motion.div>
      </div>
    </dialog>
  );
}
