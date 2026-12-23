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

const OPEN = { type: 'spring', visualDuration: 0.5, bounce: 0 } as const;
const CLOSE = { type: 'spring', visualDuration: 0.36, bounce: 0 } as const;
const CLOSED_AT = 0.01;
const FADE = { duration: 0.2, ease: EASINGS[0].curve } as const;
const SCRIM_OPACITY = 0.25;
const DRAG_CORNER_PX = 40;

type Box = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

type Zoom = {
  readonly source: Box;
  readonly sourceRadius: number;
  readonly anchor: Box;
  readonly target: Box;
  readonly targetRadius: number;
  readonly width: number;
  readonly height: number;
};

const View = createContext<{
  readonly hero: RefObject<HTMLDivElement | null>;
  readonly progress: MotionValue<number>;
  readonly offset: MotionValue<number>;
  readonly close: () => void;
} | null>(null);

const boxOf = (rect: DOMRect): Box => ({
  left: rect.left,
  top: rect.top,
  width: rect.width,
  height: rect.height,
});

const mix = (from: number, to: number, p: number) => from + (to - from) * p;

/** How far the view has opened, from 0 at its trigger to 1 at full screen. */
export function useImmersiveProgress(): MotionValue<number> {
  const view = useContext(View);
  const opened = useMotionValue(1);
  return view?.progress ?? opened;
}

/** Only touches starting inside this region may dismiss the viewer. */
export function DismissRegion({ children }: { readonly children: ReactNode }) {
  return (
    <GestureZone>
      <Tracking>{children}</Tracking>
    </GestureZone>
  );
}

function Tracking({ children }: { readonly children: ReactNode }) {
  const view = useContext(View);
  const swipe = useSwipe({
    direction: 'down',
    reversal: 24,
    onCommit: () => view?.close(),
    onCancel: () => {
      if (view) void animate(view.offset, 0, SPRING);
    },
  });
  useMotionValueEvent(swipe.offset, 'change', (value) =>
    view?.offset.set(value),
  );
  return children;
}

/**
 * The one thing the trigger stood for, such as the video behind a thumbnail.
 *
 * The view opens with it laid over the trigger, and closes back into it.
 * Give it the trigger's shape, a 16:9 box for a 16:9 thumbnail.
 */
export function ImmersiveHero({
  className,
  children,
}: {
  /** Its size and place in the view. */
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const view = useContext(View);
  return (
    <div
      ref={view?.hero ?? null}
      data-immersive-hero=""
      className={cn('relative overflow-hidden', className)}
    >
      {children}
    </div>
  );
}

/**
 * A full-screen view that grows out of its trigger and shrinks back into it.
 *
 * The whole view is one surface, clipped to the trigger's shape and
 * corners, so it reads as the trigger itself opening. A pull down on a
 * `DismissRegion` carries it with the finger. Keep the trigger mounted so
 * focus and motion can return to it; it is hidden while the view is open.
 */
export function ImmersiveView({
  source,
  title,
  onCloseStart,
  onClose,
  children,
}: {
  /** What it opens from: the thumbnail its `ImmersiveHero` stands for, or the trigger. */
  readonly source: HTMLElement;
  readonly title: string;
  /** The moment it starts to close, to bring back what it covered at once. */
  readonly onCloseStart?: () => void;
  /** Once it has closed: remove it. */
  readonly onClose: () => void;
  readonly children: (close: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const zoom = useRef<Zoom | null>(null);
  const closing = useRef(false);
  const reduced = useReducedMotion() === true;
  const progress = useMotionValue(1);
  const offset = useMotionValue(0);
  const shrink = useTransform(offset, [0, 400], [1, 0.82], { clamp: false });
  const dragRadius = useTransform(offset, [0, 160], [0, DRAG_CORNER_PX]);
  const dragClip = useTransform(dragRadius, (r) => `inset(0px round ${r}px)`);
  const scrim = useTransform(progress, [0, 1], [0, SCRIM_OPACITY]);

  const transform = useTransform(() => {
    const z = zoom.current;
    const p = progress.get();
    if (!z) return 'none';
    const scale = mix(z.source.width, z.target.width, p) / z.anchor.width;
    const x = mix(z.source.left, z.target.left, p) - scale * z.anchor.left;
    const y = mix(z.source.top, z.target.top, p) - scale * z.anchor.top;
    return `translate(${x}px, ${y}px) scale(${scale})`;
  });

  const clipPath = useTransform(() => {
    const z = zoom.current;
    const p = progress.get();
    if (!z) return 'none';
    const scale = mix(z.source.width, z.target.width, p) / z.anchor.width;
    const startBottom =
      z.anchor.top + (z.anchor.width * z.source.height) / z.source.width;
    const top = mix(z.anchor.top, 0, p);
    const left = mix(z.anchor.left, 0, p);
    const right = mix(z.width - z.anchor.left - z.anchor.width, 0, p);
    const bottom = mix(z.height - startBottom, 0, p);
    const radius = mix(z.sourceRadius, z.targetRadius, p) / scale;
    return `inset(${top}px ${right}px ${bottom}px ${left}px round ${radius}px)`;
  });

  const opacity = useTransform(() => (zoom.current ? 1 : progress.get()));

  function measure(): Zoom | null {
    const view = surface.current;
    if (reduced || !view || !source.isConnected) return null;
    const from = source.getBoundingClientRect();
    if (!from.width || !from.height) return null;
    const frame = view.getBoundingClientRect();
    const anchor = hero.current
      ? boxOf(hero.current.getBoundingClientRect())
      : boxOf(frame);
    if (!anchor.width || !frame.height) return null;
    return {
      source: boxOf(from),
      sourceRadius:
        parseFloat(getComputedStyle(source).borderTopLeftRadius) || 0,
      anchor: {
        left: anchor.left - frame.left,
        top: anchor.top - frame.top,
        width: anchor.width,
        height: anchor.height,
      },
      target: anchor,
      targetRadius: 0,
      width: frame.width,
      height: frame.height,
    };
  }

  useLayoutEffect(() => {
    const element = dialog.current!;
    const root = element.ownerDocument.documentElement;
    const previous = root.style.overflow;
    element.showModal();
    root.style.overflow = 'hidden';
    zoom.current = measure();
    if (zoom.current) source.style.visibility = 'hidden';
    progress.jump(0);
    void animate(progress, 1, zoom.current ? OPEN : FADE);
    return () => {
      root.style.overflow = previous;
      source.style.visibility = '';
      element.close();
    };
  }, []);

  function close() {
    if (closing.current) return;
    closing.current = true;
    onCloseStart?.();
    const z = zoom.current;
    const view = surface.current;
    if (z && view && source.isConnected) {
      const now = boxOf((hero.current ?? view).getBoundingClientRect());
      const from = source.getBoundingClientRect();
      const anchored = progress.get() > 0.999;
      const scale = now.width / z.anchor.width;
      if (anchored) {
        zoom.current = {
          ...z,
          source: from.width ? boxOf(from) : z.source,
          target: now,
          targetRadius: dragRadius.get() * scale,
        };
        offset.jump(0);
      } else void animate(offset, 0, CLOSE);
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      stop();
      onClose();
    };
    const stop = progress.on('change', (p) => {
      if (p <= CLOSED_AT) finish();
    });
    void animate(progress, 0, zoom.current ? CLOSE : FADE).then(finish);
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
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-black"
        style={{ opacity: scrim }}
      />
      <motion.div
        className="absolute inset-0"
        style={
          reduced
            ? {}
            : {
                y: offset,
                scale: shrink,
                transformOrigin: '50% 0%',
                clipPath: dragClip,
              }
        }
      >
        <motion.div
          ref={surface}
          style={{
            transform,
            clipPath,
            opacity,
            transformOrigin: '0 0',
            paddingBlock:
              'var(--safe-top,env(safe-area-inset-top)) var(--safe-bottom,env(safe-area-inset-bottom))',
          }}
          className="flex size-full flex-col overflow-hidden bg-background will-change-transform"
        >
          <View.Provider value={{ hero, progress, offset, close }}>
            {children(close)}
          </View.Provider>
        </motion.div>
      </motion.div>
    </dialog>
  );
}
