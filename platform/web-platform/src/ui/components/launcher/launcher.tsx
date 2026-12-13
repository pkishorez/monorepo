import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Maximize2Icon, Minimize2Icon, PlusIcon } from 'lucide-react';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { Button } from '../button/index.ts';
import { cn } from '../../foundations/index.ts';
import { Pull } from './drag.tsx';
import { trapTab, useKeyboard } from './keyboard.ts';
import {
  clamp,
  clipOf,
  CLOSES,
  CONTENT_COMES,
  CONTENT_FROM,
  CONTENT_LEAVES,
  CONTENT_RISE,
  CONTENT_STAGGER,
  crossOf,
  FADES,
  fillOf,
  type Geometry,
  GROWS,
  LETS_GO,
  nearly,
  NO_GEOMETRY,
  OPENS,
  passes,
  PRESSED_SCALE,
  PRESSES,
  rectOf,
  shrunkOf,
  TURNS,
  WIDTH,
  widthIn,
} from './motion.ts';
import {
  BODY_CLASS,
  BOX_CLASS,
  BUTTON_CLASS,
  CLOSE_CLASS,
  CONTENT_CLASS,
  CROSS_CLASS,
  CROSS_ICON_CLASS,
  DOCK_CLASS,
  EDGE_CLASS,
  FILL_CLASS,
  FRAME_CLASS,
  HANDLE_CLASS,
  HEAD_CLASS,
  HEAD_SLOT_CLASS,
  LARGE,
  SURFACE_CLASS,
} from './styles.ts';

export type LauncherProps = {
  /** What the round button and the open panel are called, for screen readers. */
  readonly label: string;
  /** Whether it is open: the caller keeps it, or leave it out for the Launcher to. */
  readonly open?: boolean | undefined;
  /** Whether it starts open when the caller does not keep `open`. */
  readonly defaultOpen?: boolean | undefined;
  /** The button, Escape, the close button or a swipe opened or closed it. */
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  /** What sits in the header, left of the close button, such as a title or a picker. */
  readonly header?: ReactNode;
  /** What is held at the foot, above the software keyboard, such as a Composer. */
  readonly dock?: ReactNode;
  /**
   * Focused as it opens: at once with a mouse or keys, and once it looks
   * open on a touch screen.
   */
  readonly focusOnOpen?: RefObject<HTMLElement | null> | undefined;
  /** It took the whole screen, as on a phone, or gave it back: for a tab bar around the page. */
  readonly onFillsScreen?: ((fills: boolean) => void) | undefined;
  /** Where it is put: the end of `<body>` by default. */
  readonly container?: HTMLElement | null | undefined;
  /** For the frame around the app, to give the panel other edges to keep to. */
  readonly className?: string | undefined;
  /** The panel's body, between the header and the dock. */
  readonly children?: ReactNode;
};

/**
 * A round button at the bottom right that grows into a panel and shrinks
 * back into itself, as one surface.
 *
 * On a desktop the panel stands on the right, resized from its left edge
 * and grown to the whole window with its expand button. On a phone it is
 * the whole screen, closed by its ×, Escape, a swipe right from the left
 * edge or pulling the header down.
 */
export function Launcher({
  open: kept,
  defaultOpen = false,
  onOpenChange,
  container,
  ...props
}: LauncherProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = kept ?? own;
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setTarget(container ?? document.body);
  }, [container]);
  if (target === null) return null;
  return createPortal(
    <GestureProvider>
      <Surface
        {...props}
        open={open}
        setOpen={(next) => {
          if (kept === undefined) setOwn(next);
          onOpenChange?.(next);
        }}
      />
    </GestureProvider>,
    target,
  );
}

type SurfaceProps = Omit<
  LauncherProps,
  'open' | 'defaultOpen' | 'onOpenChange' | 'container'
> & {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
};

const OVER = '[role="alertdialog"], [role="menu"], [role="listbox"]';

const matches = (query: string) =>
  typeof window !== 'undefined' && window.matchMedia?.(query).matches === true;

const still = () => matches('(prefers-reduced-motion: reduce)');

const watchLarge = (changed: () => void) => {
  const list = window.matchMedia?.(LARGE);
  list?.addEventListener('change', changed);
  return () => list?.removeEventListener('change', changed);
};

const useLarge = () =>
  useSyncExternalStore(
    watchLarge,
    useCallback(() => matches(LARGE), []),
    () => false,
  );

const WIDTH_KEY = 'kestack:launcher:width';

const storedWidth = () => {
  try {
    const kept = Number(globalThis.localStorage?.getItem(WIDTH_KEY));
    return Number.isFinite(kept) && kept > 0 ? kept : WIDTH.first;
  } catch {
    return WIDTH.first;
  }
};

const storeWidth = (width: number) => {
  try {
    globalThis.localStorage?.setItem(WIDTH_KEY, String(width));
  } catch {
    return;
  }
};

const radiusOf = (element: Element) =>
  Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;

type Moving = Array<AnimationPlaybackControls>;

type Axis = 'x' | 'y';

const PARTS = 3;

function Surface({
  label,
  header,
  dock,
  focusOnOpen,
  onFillsScreen,
  className,
  children,
  open,
  setOpen,
}: SurfaceProps) {
  const large = useLarge();
  const keyboard = useKeyboard(open && !large);
  const [full, setFull] = useState(false);
  const [width, setWidth] = useState(storedWidth);
  const [resizing, setResizing] = useState(false);

  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);

  const geometry = useMotionValue<Geometry>(NO_GEOMETRY);
  const opened = useMotionValue(open ? 1 : 0);
  const grown = useMotionValue(0);
  const dx = useMotionValue(0);
  const dy = useMotionValue(0);
  const pressed = useMotionValue(1);
  const shown = useMotionValue(1);
  const parts = [
    useMotionValue(open ? 1 : 0),
    useMotionValue(open ? 1 : 0),
    useMotionValue(open ? 1 : 0),
  ] as const;
  const rises = [
    useMotionValue(0),
    useMotionValue(0),
    useMotionValue(0),
  ] as const;

  const latest = useRef({ open, setOpen, large, full, onFillsScreen });
  latest.current = { open, setOpen, large, full, onFillsScreen };
  const was = useRef(open);
  const moving = useRef<Moving>([]);
  const waiting = useRef<Array<() => void>>([]);
  const dragged = useRef<{ axis: Axis; velocity: number } | null>(null);

  const stop = () => {
    for (const each of moving.current) each.stop();
    for (const each of waiting.current) each();
    moving.current = [];
    waiting.current = [];
  };

  const measure = () => {
    const outer = frame.current;
    const round = button.current;
    if (outer === null || round === null) return;
    const at = outer.getBoundingClientRect();
    const own = round.getBoundingClientRect();
    const whole = {
      left: 0,
      top: 0,
      right: at.width,
      bottom: at.height,
    };
    const side = latest.current.large
      ? { ...whole, left: Math.max(at.width - widthIn(width, at.width), 0) }
      : whole;
    geometry.set({
      width: at.width,
      height: at.height,
      button: {
        left: own.left - at.left,
        top: own.top - at.top,
        right: own.right - at.left,
        bottom: own.bottom - at.top,
      },
      side,
      full: whole,
      radius:
        latest.current.large && content.current !== null
          ? radiusOf(content.current)
          : 0,
    });
  };

  const reveal = () => {
    const quiet = still();
    for (let index = 0; index < PARTS; index += 1) {
      const how = { ...CONTENT_COMES, delay: index * CONTENT_STAGGER };
      moving.current.push(animate(parts[index]!, 1, how));
      if (quiet) rises[index]!.jump(0);
      else moving.current.push(animate(rises[index]!, 0, how));
    }
  };

  const focusIn = (settled: boolean) => {
    const wanted = focusOnOpen?.current ?? null;
    const coarse = matches('(pointer: coarse)');
    if (wanted !== null && (!coarse || settled))
      return wanted.focus({ preventScroll: true });
    if (!box.current?.contains(document.activeElement))
      box.current?.focus({ preventScroll: true });
  };

  const begin = () => {
    stop();
    measure();
    latest.current.onFillsScreen?.(!latest.current.large);
    const active = document.activeElement;
    restore.current =
      active instanceof HTMLElement && !box.current?.contains(active)
        ? active
        : null;
    grown.jump(latest.current.full ? 1 : 0);
    if (still()) {
      opened.jump(1);
      dx.jump(0);
      dy.jump(0);
      for (const each of parts) each.jump(1);
      for (const each of rises) each.jump(0);
      shown.jump(0);
      moving.current.push(animate(shown, 1, FADES));
      focusIn(true);
      return;
    }
    for (let index = 0; index < PARTS; index += 1) {
      if (parts[index]!.get() < 1) rises[index]!.jump(CONTENT_RISE);
    }
    focusIn(false);
    waiting.current.push(nearly(opened, 1, () => focusIn(true)));
    if (opened.get() >= CONTENT_FROM) reveal();
    else {
      let revealed = false;
      const stopWatching = opened.on('change', (now) => {
        if (revealed || now < CONTENT_FROM) return;
        revealed = true;
        queueMicrotask(stopWatching);
        reveal();
      });
      waiting.current.push(stopWatching);
    }
    moving.current.push(
      animate(opened, 1, OPENS),
      animate(dx, 0, LETS_GO),
      animate(dy, 0, LETS_GO),
    );
  };

  const end = () => {
    stop();
    measure();
    latest.current.onFillsScreen?.(false);
    const thrown = dragged.current;
    dragged.current = null;
    const back = restore.current ?? button.current;
    restore.current = null;
    if (box.current?.contains(document.activeElement) || thrown === null)
      back?.focus({ preventScroll: true });
    for (const each of parts)
      moving.current.push(animate(each, 0, CONTENT_LEAVES));
    if (still()) {
      const fade = animate(shown, 0, { ...FADES, duration: 0.15 });
      moving.current.push(fade);
      waiting.current.push(
        nearly(shown, 0, () => {
          opened.jump(0);
          dx.jump(0);
          dy.jump(0);
          moving.current.push(animate(shown, 1, FADES));
        }),
      );
      return;
    }
    if (thrown === null) {
      moving.current.push(
        animate(opened, 0, CLOSES),
        animate(dx, 0, CLOSES),
        animate(dy, 0, CLOSES),
      );
      return;
    }
    const { width: across, height: down } = geometry.get();
    const span = thrown.axis === 'x' ? across : down;
    moving.current.push(
      animate(opened, 0, {
        ...LETS_GO,
        velocity: -thrown.velocity / Math.max(span, 1),
      }),
      animate(dx, 0, {
        ...LETS_GO,
        velocity: thrown.axis === 'x' ? thrown.velocity : 0,
      }),
      animate(dy, 0, {
        ...LETS_GO,
        velocity: thrown.axis === 'y' ? thrown.velocity : 0,
      }),
    );
  };

  useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (open) begin();
    else end();
  }, [open]);

  useLayoutEffect(() => {
    if (open) {
      latest.current.onFillsScreen?.(!large);
      focusIn(true);
    }
    return () => {
      for (const each of moving.current) each.stop();
    };
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [large, width, full]);

  useLayoutEffect(() => {
    const outer = frame.current;
    if (outer === null) return;
    const sizes =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => measure());
    sizes?.observe(outer);
    addEventListener('resize', measure);
    return () => {
      sizes?.disconnect();
      removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const pressedKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === 'Tab' && box.current !== null)
        return trapTab(event, box.current);
      if (event.key !== 'Escape' || document.querySelector(OVER) !== null)
        return;
      event.preventDefault();
      latest.current.setOpen(false);
    };
    addEventListener('keydown', pressedKey);
    return () => removeEventListener('keydown', pressedKey);
  }, [open]);

  const grow = (to: boolean, fromKeys: boolean) => {
    setFull(to);
    if (fromKeys || still()) return grown.jump(to ? 1 : 0);
    moving.current.push(animate(grown, to ? 1 : 0, GROWS));
  };

  const press = (down: boolean) => {
    if (still()) return;
    animate(pressed, down ? PRESSED_SCALE : 1, PRESSES);
  };

  const drag = {
    start: (axis: Axis) => {
      for (const each of moving.current) each.stop();
      moving.current = [];
      (axis === 'x' ? dy : dx).jump(0);
    },
    follow: (axis: Axis, at: number) => (axis === 'x' ? dx : dy).set(at),
    release: (axis: Axis, at: SwipeRelease | undefined) => {
      const offset = (axis === 'x' ? dx : dy).get();
      const { width: across, height: down } = geometry.get();
      const span = axis === 'x' ? across : down;
      const velocity = at?.velocity ?? 0;
      if (at !== undefined && passes(offset, at, span)) {
        dragged.current = { axis, velocity };
        latest.current.setOpen(false);
        requestAnimationFrame(() => {
          if (!latest.current.open) return;
          dragged.current = null;
          moving.current.push(
            animate(axis === 'x' ? dx : dy, 0, { ...LETS_GO, velocity }),
          );
        });
        return;
      }
      moving.current.push(
        animate(axis === 'x' ? dx : dy, 0, { ...LETS_GO, velocity }),
      );
    },
  };

  const clip = useTransform(() =>
    clipOf(geometry.get(), opened.get(), grown.get()),
  );
  const origin = useTransform(() => {
    const rect = rectOf(geometry.get(), opened.get(), grown.get());
    return `${(rect.left + rect.right) / 2}px ${(rect.top + rect.bottom) / 2}px`;
  });
  const scale = useTransform(() => {
    const { width: across, height: down } = geometry.get();
    return (
      pressed.get() *
      Math.min(shrunkOf(dx.get(), across), shrunkOf(dy.get(), down))
    );
  });
  const fill = useTransform(() => fillOf(opened.get()));
  const ink = useTransform(() => 1 - fillOf(opened.get()));
  const crossX = useTransform(
    () => crossOf(geometry.get(), opened.get(), grown.get()).x - 12,
  );
  const crossY = useTransform(
    () => crossOf(geometry.get(), opened.get(), grown.get()).y - 12,
  );
  const turn = useTransform(() => TURNS * clamp(opened.get()));

  const sized = large && !full;
  const shownWidth = sized ? widthIn(width, geometry.get().width || width) : 0;

  return (
    <>
      <div
        ref={frame}
        data-slot="launcher"
        data-open={open ? '' : undefined}
        style={
          keyboard === null
            ? undefined
            : {
                top: keyboard.top,
                height: keyboard.height,
                bottom: 'auto',
                ['--safe-bottom' as string]: '0px',
              }
        }
        className={cn(FRAME_CLASS, className)}
      >
        <motion.div
          ref={box}
          role={open ? 'dialog' : undefined}
          aria-modal={open ? true : undefined}
          aria-label={open ? label : undefined}
          aria-hidden={open ? undefined : true}
          tabIndex={-1}
          data-slot="launcher-panel"
          style={{
            clipPath: clip,
            WebkitClipPath: clip,
            x: dx,
            y: dy,
            scale,
            transformOrigin: origin,
            opacity: shown,
          }}
          className={BOX_CLASS}
        >
          <div className={SURFACE_CLASS} />
          <div
            ref={content}
            inert={!open}
            style={{ width: sized ? shownWidth : '100%' }}
            className={CONTENT_CLASS}
          >
            <GestureZone trapped className={HEAD_CLASS}>
              <Pull axis="y" enabled={open && !large} drag={drag} />
              <Part
                value={parts[0]}
                rise={rises[0]}
                className={HEAD_SLOT_CLASS}
              >
                <div className={HEAD_SLOT_CLASS}>{header}</div>
                {large && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={full ? 'Make smaller' : 'Expand'}
                    aria-pressed={full}
                    onClick={(event) => grow(!full, event.detail === 0)}
                  >
                    {full ? (
                      <Minimize2Icon aria-hidden />
                    ) : (
                      <Maximize2Icon aria-hidden />
                    )}
                  </Button>
                )}
              </Part>
              <button
                type="button"
                aria-label="Close"
                onClick={() => latest.current.setOpen(false)}
                className={CLOSE_CLASS}
              />
            </GestureZone>
            <Part value={parts[1]} rise={rises[1]} className={BODY_CLASS}>
              {children}
            </Part>
            <Part value={parts[2]} rise={rises[2]} className={DOCK_CLASS}>
              {dock}
            </Part>
            <GestureZone trapped className={EDGE_CLASS}>
              <Pull axis="x" enabled={open && !large} drag={drag} />
            </GestureZone>
            {sized && (
              <Handle
                width={shownWidth}
                resizing={resizing}
                onResizing={setResizing}
                onWidth={(next) =>
                  setWidth(widthIn(next, geometry.get().width || next))
                }
              />
            )}
          </div>
          <motion.div
            aria-hidden
            className={FILL_CLASS}
            style={{ opacity: fill, pointerEvents: 'none' }}
          />
          <motion.div
            aria-hidden
            style={{ x: crossX, y: crossY, rotate: turn }}
            className={CROSS_CLASS}
          >
            <motion.span
              style={{ opacity: fill }}
              className={cn(CROSS_ICON_CLASS, 'text-primary-foreground')}
            >
              <PlusIcon className="size-6" />
            </motion.span>
            <motion.span
              style={{ opacity: ink }}
              className={cn(CROSS_ICON_CLASS, 'text-foreground')}
            >
              <PlusIcon className="size-6" />
            </motion.span>
          </motion.div>
        </motion.div>
      </div>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        inert={open}
        data-slot="launcher-button"
        data-open={open ? '' : undefined}
        onClick={() => latest.current.setOpen(true)}
        onPointerDown={() => press(true)}
        onPointerUp={() => press(false)}
        onPointerLeave={() => press(false)}
        onPointerCancel={() => press(false)}
        className={BUTTON_CLASS}
      />
    </>
  );
}

function Part({
  value,
  rise,
  className,
  children,
}: {
  readonly value: MotionValue<number>;
  readonly rise: MotionValue<number>;
  readonly className: string;
  readonly children: ReactNode;
}) {
  return (
    <motion.div style={{ opacity: value, y: rise }} className={className}>
      {children}
    </motion.div>
  );
}

const STEP = 16;

function Handle({
  width,
  resizing,
  onResizing,
  onWidth,
}: {
  readonly width: number;
  readonly resizing: boolean;
  readonly onResizing: (resizing: boolean) => void;
  readonly onWidth: (width: number) => void;
}) {
  const from = useRef<{ x: number; width: number } | null>(null);
  const latest = useRef(width);
  latest.current = width;
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize"
      aria-valuenow={width}
      aria-valuemin={WIDTH.least}
      aria-valuemax={WIDTH.most}
      tabIndex={0}
      data-resizing={resizing ? '' : undefined}
      onPointerDown={(event) => {
        if (event.pointerType === 'touch' || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = { x: event.clientX, width: latest.current };
        onResizing(true);
      }}
      onPointerMove={(event) => {
        const start = from.current;
        if (start === null) return;
        onWidth(start.width + start.x - event.clientX);
      }}
      onPointerUp={() => {
        if (from.current === null) return;
        from.current = null;
        onResizing(false);
        storeWidth(latest.current);
      }}
      onLostPointerCapture={() => {
        if (from.current === null) return;
        from.current = null;
        onResizing(false);
        storeWidth(latest.current);
      }}
      onKeyDown={(event) => {
        const by =
          event.key === 'ArrowLeft'
            ? STEP
            : event.key === 'ArrowRight'
              ? -STEP
              : event.key === 'Home'
                ? WIDTH.least - latest.current
                : event.key === 'End'
                  ? WIDTH.most - latest.current
                  : null;
        if (by === null) return;
        event.preventDefault();
        onWidth(latest.current + by);
        storeWidth(latest.current + by);
      }}
      className={HANDLE_CLASS}
    />
  );
}
