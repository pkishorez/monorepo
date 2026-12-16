import { GestureProvider, GestureZone, tension } from '@kestack/use-gesture';
import { Maximize2Icon, Minimize2Icon, XIcon } from 'lucide-react';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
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
import { Button } from '../button/index.ts';
import { Pull } from './drag.tsx';
import { trapTab, useKeyboard } from './keyboard.ts';
import {
  awayOf,
  clipOf,
  CLOSES,
  type Detent,
  FADES,
  type Geometry,
  GROWS,
  LETS_GO,
  nearly,
  NO_GEOMETRY,
  OPENS,
  PULL,
  settleOf,
  SHEET_RADIUS,
  sheetOf,
  topOf,
  WIDTH,
  widthIn,
} from './motion.ts';
import {
  BODY_CLASS,
  BOX_CLASS,
  DIM_CLASS,
  DOCK_CLASS,
  FRAME_CLASS,
  GRIP_CLASS,
  HANDLE_CLASS,
  HEAD_CLASS,
  HEAD_SLOT_CLASS,
  HEAD_ZONE_CLASS,
  LARGE,
  ROOM_CLASS,
  ROW_CLASS,
  SHEET_CONTENT_CLASS,
  SIDE_CONTENT_CLASS,
  SIDE_FRAME_CLASS,
  SURFACE_CLASS,
} from './styles.ts';

export type LauncherProps = {
  /** What the open panel is called, for screen readers. */
  readonly label: string;
  /** Whether it is open: the caller keeps it, or leave it out for the Launcher to. */
  readonly open?: boolean | undefined;
  /** Whether it starts open when the caller does not keep `open`. */
  readonly defaultOpen?: boolean | undefined;
  /** Escape, the close button, a tap on the dimmed page or a swipe closed it. */
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  /** Whether it fills the page (a phone) or the window (a desktop): the caller keeps it, or leave it out for the Launcher to. */
  readonly full?: boolean | undefined;
  /** A drag, a press on the dock or the expand button made it fill, or not. */
  readonly onFullChange?: ((full: boolean) => void) | undefined;
  /** What sits in the header, left of the close button, such as a title or a picker. */
  readonly header?: ReactNode;
  /** What is held at the foot, above the software keyboard, such as a Composer. */
  readonly dock?: ReactNode;
  /** Focused as it opens with a mouse or keys, never on a touch screen. */
  readonly focusOnOpen?: RefObject<HTMLElement | null> | undefined;
  /** Where it is put: the end of `<body>` by default. */
  readonly container?: HTMLElement | null | undefined;
  /** For the frame around it, to give the panel other edges to keep to. */
  readonly className?: string | undefined;
  /** The panel's body, between the header and the dock. */
  readonly children?: ReactNode;
};

/**
 * A companion to the whole page, such as a chat with its agent, opened by
 * a button the page places.
 *
 * On a phone it is a sheet from the bottom, half the page high: pulled up
 * it fills the page, pulled down it goes back to half and then away. A
 * press on its dock fills the page first, so the software keyboard never
 * squeezes it. On a desktop it is a panel on the right, resized from its
 * left edge and grown to the whole window with its expand button.
 */
export function Launcher({
  open: kept,
  defaultOpen = false,
  onOpenChange,
  full: keptFull,
  onFullChange,
  container,
  ...props
}: LauncherProps) {
  const [own, setOwn] = useState(defaultOpen);
  const [ownFull, setOwnFull] = useState(false);
  const open = kept ?? own;
  const full = keptFull ?? ownFull;
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setTarget(container ?? document.body);
  }, [container]);
  if (target === null) return null;
  const shown = {
    ...props,
    open,
    setOpen: (next: boolean) => {
      if (kept === undefined) setOwn(next);
      onOpenChange?.(next);
    },
    full,
    setFull: (next: boolean) => {
      if (next === full) return;
      if (keptFull === undefined) setOwnFull(next);
      onFullChange?.(next);
    },
  };
  return createPortal(
    <GestureProvider>
      <Surface {...shown} />
    </GestureProvider>,
    target,
  );
}

type SurfaceProps = Omit<
  LauncherProps,
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
  | 'full'
  | 'onFullChange'
  | 'container'
> & {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  readonly full: boolean;
  readonly setFull: (full: boolean) => void;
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

function Surface(props: SurfaceProps) {
  return useLarge() ? <Side {...props} /> : <Sheet {...props} />;
}

type Moving = Array<AnimationPlaybackControls>;

const useMoving = () => {
  const moving = useRef<Moving>([]);
  const waiting = useRef<Array<() => void>>([]);
  const stop = () => {
    for (const each of moving.current) each.stop();
    for (const each of waiting.current) each();
    moving.current = [];
    waiting.current = [];
  };
  useEffect(() => stop, []);
  return {
    stop,
    run: (controls: AnimationPlaybackControls) => moving.current.push(controls),
    wait: (cancel: () => void) => waiting.current.push(cancel),
  };
};

const useDialog = ({
  open,
  setOpen,
  box,
  focusOnOpen,
}: {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  readonly box: RefObject<HTMLDivElement | null>;
  readonly focusOnOpen: RefObject<HTMLElement | null> | undefined;
}) => {
  const restore = useRef<HTMLElement | null>(null);
  const latest = useRef(setOpen);
  latest.current = setOpen;

  const focusIn = () => {
    const wanted = focusOnOpen?.current ?? null;
    if (wanted !== null && !matches('(pointer: coarse)'))
      return wanted.focus({ preventScroll: true });
    if (!box.current?.contains(document.activeElement))
      box.current?.focus({ preventScroll: true });
  };

  const opening = () => {
    const active = document.activeElement;
    restore.current =
      active instanceof HTMLElement && !box.current?.contains(active)
        ? active
        : null;
    focusIn();
  };

  const closing = () => {
    const back = restore.current;
    restore.current = null;
    if (box.current?.contains(document.activeElement))
      back?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    if (open) focusIn();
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
      latest.current(false);
    };
    addEventListener('keydown', pressedKey);
    return () => removeEventListener('keydown', pressedKey);
  }, [open]);

  return { opening, closing };
};

const useChanged = (
  open: boolean,
  opening: () => void,
  closing: () => void,
) => {
  const was = useRef(open);
  useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (open) opening();
    else closing();
  }, [open]);
};

function Close({ onClose }: { readonly onClose: () => void }) {
  return (
    <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
      <XIcon aria-hidden />
    </Button>
  );
}

function Sheet({
  label,
  header,
  dock,
  focusOnOpen,
  className,
  children,
  open,
  setOpen,
  full,
  setFull,
}: SurfaceProps) {
  const keyboard = useKeyboard(open);
  const room = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const height = useMotionValue(0);
  const top = useMotionValue(open ? 0 : Number.MAX_SAFE_INTEGER);
  const layout = useMotionValue(0);
  const shown = useMotionValue(1);
  const wanted: Detent = full ? 'full' : 'half';
  const detent = useRef<Detent>(wanted);
  const base = useRef(0);
  const thrown = useRef<number | null>(null);
  const latest = useRef({ open, setOpen, setFull, wanted });
  latest.current = { open, setOpen, setFull, wanted };
  const { stop, run, wait } = useMoving();
  const dialog = useDialog({ open, setOpen, box, focusOnOpen });

  const restAt = (at: Detent) => topOf(at, height.get());

  const rest = (at: Detent) => {
    layout.set(restAt(at));
    latest.current.setFull(at === 'full');
  };

  const jump = (at: Detent) => {
    stop();
    detent.current = at;
    rest(at);
    top.jump(restAt(at));
  };

  const measure = () => {
    const at = room.current?.getBoundingClientRect().height ?? 0;
    if (at === height.get()) return;
    height.set(at);
    if (!latest.current.open) return top.jump(at);
    jump(detent.current);
  };

  const settle = (at: Detent, velocity: number) => {
    stop();
    detent.current = at;
    const to = restAt(at);
    if (still()) {
      rest(at);
      return top.jump(to);
    }
    run(animate(top, to, { ...LETS_GO, velocity }));
    wait(nearly(top, to, () => rest(at)));
  };

  const opening = () => {
    stop();
    measure();
    const at = latest.current.wanted;
    detent.current = at;
    rest(at);
    dialog.opening();
    if (still()) {
      top.jump(restAt(at));
      shown.jump(0);
      return run(animate(shown, 1, FADES));
    }
    run(animate(top, restAt(at), OPENS));
  };

  const closing = () => {
    stop();
    dialog.closing();
    const velocity = thrown.current;
    thrown.current = null;
    const away = height.get();
    if (still()) {
      run(animate(shown, 0, FADES));
      return wait(
        nearly(shown, 0, () => {
          top.jump(away);
          shown.jump(1);
        }),
      );
    }
    run(
      animate(top, away, velocity === null ? CLOSES : { ...LETS_GO, velocity }),
    );
  };

  useChanged(open, opening, closing);

  useLayoutEffect(() => {
    const at = room.current;
    if (at === null) return;
    measure();
    const sizes =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => measure());
    sizes?.observe(at);
    addEventListener('resize', measure);
    return () => {
      sizes?.disconnect();
      removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (keyboard !== null && detent.current === 'half') jump('full');
  }, [keyboard]);

  useLayoutEffect(() => {
    if (open && detent.current !== wanted) settle(wanted, 0);
  }, [wanted]);

  const drag = {
    start: () => {
      stop();
      base.current = top.get();
    },
    follow: (down: number) => {
      const at = base.current + down;
      top.set(at >= 0 ? at : tension(at, PULL));
    },
    release: (velocity: number, reversed: boolean) => {
      const at = settleOf(
        top.get(),
        reversed ? 0 : velocity,
        detent.current,
        height.get(),
      );
      if (at !== 'closed') return settle(at, velocity);
      thrown.current = velocity;
      latest.current.setOpen(false);
      requestAnimationFrame(() => {
        if (!latest.current.open) return;
        thrown.current = null;
        settle(detent.current, velocity);
      });
    },
  };

  const parts = useTransform(() =>
    sheetOf(top.get(), height.get(), layout.get()),
  );
  const drop = useTransform(() => parts.get().drop);
  const lift = useTransform(() => parts.get().lift);
  const dim = useTransform(() => parts.get().dim * shown.get());
  const clip = useTransform(
    () =>
      `inset(${parts.get().edge}px 0 0 0 round ${SHEET_RADIUS}px ${SHEET_RADIUS}px 0 0)`,
  );

  return (
    <div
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
      className={`${FRAME_CLASS} ${className ?? ''}`}
    >
      <motion.div
        aria-hidden
        data-open={open ? '' : undefined}
        style={{ opacity: dim }}
        onClick={() => latest.current.setOpen(false)}
        className={DIM_CLASS}
      />
      <div ref={room} data-slot="launcher-room" className={ROOM_CLASS}>
        <motion.div
          ref={box}
          role={open ? 'dialog' : undefined}
          aria-modal={open ? true : undefined}
          aria-label={open ? label : undefined}
          aria-hidden={open ? undefined : true}
          tabIndex={-1}
          inert={!open}
          data-slot="launcher-panel"
          data-detent={wanted}
          style={{
            y: drop,
            clipPath: clip,
            WebkitClipPath: clip,
            opacity: shown,
          }}
          className={BOX_CLASS}
        >
          <div className={SURFACE_CLASS} />
          <motion.div style={{ top: layout }} className={SHEET_CONTENT_CLASS}>
            <motion.div style={{ y: lift }} className={HEAD_CLASS}>
              <GestureZone trapped className={HEAD_ZONE_CLASS}>
                <Pull direction="down" enabled={open} drag={drag} />
                <Pull direction="up" enabled={open} drag={drag} />
                <div aria-hidden className={GRIP_CLASS} />
                <div className={ROW_CLASS}>
                  <div className={HEAD_SLOT_CLASS}>{header}</div>
                  <Close onClose={() => latest.current.setOpen(false)} />
                </div>
              </GestureZone>
            </motion.div>
            <GestureZone className={BODY_CLASS}>
              <Pull direction="down" enabled={open} drag={drag} />
              {children}
            </GestureZone>
            <div
              onPointerDownCapture={() => {
                if (detent.current === 'half') jump('full');
              }}
              className={DOCK_CLASS}
            >
              {dock}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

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

function Side({
  label,
  header,
  dock,
  focusOnOpen,
  className,
  children,
  open,
  setOpen,
  full,
  setFull,
}: SurfaceProps) {
  const [width, setWidth] = useState(storedWidth);
  const [resizing, setResizing] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const geometry = useMotionValue<Geometry>(NO_GEOMETRY);
  const grown = useMotionValue(0);
  const x = useMotionValue(open ? 0 : Number.MAX_SAFE_INTEGER);
  const shown = useMotionValue(1);
  const latest = useRef({ open, setOpen, full, width });
  latest.current = { open, setOpen, full, width };
  const { stop, run, wait } = useMoving();
  const dialog = useDialog({ open, setOpen, box, focusOnOpen });

  const away = () => awayOf(geometry.get(), grown.get());

  const measure = () => {
    const outer = frame.current;
    if (outer === null) return;
    const at = outer.getBoundingClientRect();
    const whole = { left: 0, top: 0, right: at.width, bottom: at.height };
    geometry.set({
      width: at.width,
      height: at.height,
      side: {
        ...whole,
        left: Math.max(at.width - widthIn(latest.current.width, at.width), 0),
      },
      full: whole,
      radius: content.current === null ? 0 : radiusOf(content.current),
    });
    if (!latest.current.open) x.jump(away());
  };

  const opening = () => {
    stop();
    measure();
    grown.jump(latest.current.full ? 1 : 0);
    dialog.opening();
    if (still()) {
      x.jump(0);
      shown.jump(0);
      return run(animate(shown, 1, FADES));
    }
    run(animate(x, 0, OPENS));
  };

  const closing = () => {
    stop();
    dialog.closing();
    if (still()) {
      run(animate(shown, 0, FADES));
      return wait(
        nearly(shown, 0, () => {
          x.jump(away());
          shown.jump(1);
        }),
      );
    }
    run(animate(x, away(), CLOSES));
  };

  useChanged(open, opening, closing);

  useLayoutEffect(() => {
    measure();
  }, [width, full]);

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

  const fromKeys = useRef(false);

  useLayoutEffect(() => {
    const to = full ? 1 : 0;
    if (grown.get() === to) return;
    if (fromKeys.current || still()) grown.jump(to);
    else run(animate(grown, to, GROWS));
    fromKeys.current = false;
  }, [full]);

  const grow = (to: boolean, keys: boolean) => {
    fromKeys.current = keys;
    setFull(to);
  };

  const clip = useTransform(() => clipOf(geometry.get(), grown.get()));
  const sized = !full;
  const shownWidth = sized ? widthIn(width, geometry.get().width || width) : 0;

  return (
    <div
      ref={frame}
      data-slot="launcher"
      data-open={open ? '' : undefined}
      className={`${SIDE_FRAME_CLASS} ${className ?? ''}`}
    >
      <motion.div
        ref={box}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        aria-label={open ? label : undefined}
        aria-hidden={open ? undefined : true}
        tabIndex={-1}
        inert={!open}
        data-slot="launcher-panel"
        style={{ x, clipPath: clip, WebkitClipPath: clip, opacity: shown }}
        className={BOX_CLASS}
      >
        <div
          ref={content}
          style={{ width: sized ? shownWidth : '100%' }}
          className={SIDE_CONTENT_CLASS}
        >
          <div className={ROW_CLASS}>
            <div className={HEAD_SLOT_CLASS}>{header}</div>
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
            <Close onClose={() => latest.current.setOpen(false)} />
          </div>
          <div className={BODY_CLASS}>{children}</div>
          <div className={DOCK_CLASS}>{dock}</div>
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
      </motion.div>
    </div>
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
  const done = () => {
    if (from.current === null) return;
    from.current = null;
    onResizing(false);
    storeWidth(latest.current);
  };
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
      onPointerUp={done}
      onLostPointerCapture={done}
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
