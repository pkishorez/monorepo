import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react';
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import type { MotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Button } from '../../../components/button/index.ts';
import { EASINGS, SPRING } from '../../../foundations/index.ts';
import {
  AREA_CLASS,
  BACKDROP_CLASS,
  BOTTOM_CLASS,
  BUTTON_CLASS,
  CAPTION_CLASS,
  COUNT_CLASS,
  NEXT_CLASS,
  PREVIOUS_CLASS,
  SCREEN_CLASS,
  SLIDE_CLASS,
  SLOT_CLASS,
  STAGE_CLASS,
  TOP_CLASS,
  TRACK_CLASS,
  VIEW_CLASS,
} from './styles.ts';
import {
  MAX_ZOOM,
  about,
  clamp,
  contain,
  cover,
  fitScale,
  fitted,
  isMoved,
  isZoomed,
  settled,
} from './place.ts';
import type { Box, Place, Point, Size } from './place.ts';
import { useTouch } from './touch.ts';
import type { Stage } from './touch.ts';

/*
 * The gallery over the page: one item at a time on the page's
 * background, its neighbours waiting a gap away on either side.
 *
 * It opens by flying the item out of its place on the page into the
 * middle of the screen, and closes by flying it back, from wherever a
 * finger left it, turned upright on the way. Before it flies back, the
 * page is scrolled, unseen behind it, until the item's place is in view.
 * An item with no place in view, or under reduced motion, fades instead.
 * A picture cropped on the page flies as itself, its crop opening out
 * as it grows and closing again as it returns.
 *
 * Each item is laid out once, at its base size: a picture fitted to the
 * area at its own shape, anything else at the size it has on the page,
 * so it wraps and reads exactly as it does there. From then on only a
 * transform moves it. Touches are in `touch.ts`; under a mouse, the
 * wheel zooms about the pointer, a drag pans while zoomed in, a click
 * shows or hides the controls, and the arrow keys and buttons move
 * between items.
 *
 * The controls show as it opens and whenever the mouse moves, and fade
 * once it is left alone, unless the pointer or focus is on them.
 */

/** Left alone this long, in ms, the controls fade. */
const IDLE_MS = 3000;
/** The gap between one item and the next, as they slide past, in px. */
const GAP = 24;
/** How far a double tap zooms in from fitted. */
const DOUBLE = 2.5;
/** A fling carries an item on as far as it would go in this many seconds. */
const MOMENTUM = 0.25;
/** Moved more than this many px, a mouse press is a drag, not a click. */
const CLICK_PX = 4;

/** How an item fades in and out when it has nowhere to fly from or to: 200ms, easing out. */
const FADE = {
  duration: 0.2,
  ease: [...EASINGS[0].curve] as [number, number, number, number],
};

/** An item's base size, whether it is a picture, and its corners at rest. */
type Base = Size & { readonly media: boolean; readonly corner: number };

/** What has been measured: the area, the screen's width, and each near item's base. */
type Frame = {
  readonly area: Box;
  readonly width: number;
  readonly bases: ReadonlyMap<number, Base>;
};

export type ViewerProps = {
  /** How many items there are. */
  readonly count: number;
  /** The item shown, or null once the gallery is closing. */
  readonly index: number | null;
  /** An item's element on the page: where it flies from and back to. */
  readonly itemAt: (index: number) => HTMLElement | undefined;
  /** Asks to show another item, or, with null, to close. */
  readonly onIndexChange: (index: number | null) => void;
  /** Closed: the flight back has landed. */
  readonly onClosed: () => void;
  /** Where an item's view is drawn, or null once its slot is gone. */
  readonly onSlot: (index: number, slot: HTMLElement | null) => void;
  /** Where the shown item's caption is drawn. */
  readonly onCaptionSlot: (slot: HTMLElement | null) => void;
};

export function Viewer({
  count,
  index,
  itemAt,
  onIndexChange,
  onClosed,
  onSlot,
  onCaptionSlot,
}: ViewerProps) {
  const reduced = useReducedMotion() === true;
  // The item shown: the one asked for, or, while closing, the last one.
  const kept = useRef(index ?? 0);
  if (index !== null) kept.current = index;
  const at = kept.current;
  const near = [at - 1, at, at + 1].filter((n) => n >= 0 && n < count);

  const root = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const latest = useRef<Frame | null>(null);
  const leaving = useRef(false);
  const [closing, setClosing] = useState(false);
  /** The item just moved away from, kept where it was as it slides off. */
  const [left, setLeft] = useState<{
    readonly index: number;
    readonly place: Place;
  } | null>(null);
  const [moved, setMoved] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  // Where the shown item is, and how its crop, corners and fade are.
  const scale = useMotionValue(1);
  const turn = useMotionValue(0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const cropX = useMotionValue(0);
  const cropY = useMotionValue(0);
  const corner = useMotionValue(0);
  const opacity = useMotionValue(1);
  const clipPath = useMotionTemplate`inset(${cropY}px ${cropX}px round ${corner}px)`;
  // How much of the background shows, and how far the row of items is slid.
  const backdrop = useMotionValue(0);
  const track = useMotionValue(0);

  // 1. Measuring.
  const slots = useRef(new Map<number, HTMLElement>());
  const slotRefs = useRef(
    new Map<number, (slot: HTMLElement | null) => void>(),
  );
  const report = useRef(onSlot);
  report.current = onSlot;
  /** A slot's ref, the same one each render, so React never swaps it. */
  const slotRef = (n: number) => {
    let ref = slotRefs.current.get(n);
    if (ref === undefined) {
      ref = (slot) => {
        if (slot === null) slots.current.delete(n);
        else slots.current.set(n, slot);
        report.current(n, slot);
      };
      slotRefs.current.set(n, ref);
    }
    return ref;
  };

  const baseOf = (n: number, area: Size): Base => {
    const view = slots.current.get(n)?.firstElementChild ?? null;
    const subject = subjectOf(itemAt(n));
    const corner = cornerOf(subject);
    const media = view === null ? isMedia(subject) : isMedia(view);
    if (media) {
      const natural = naturalOf(view) ??
        naturalOf(subject) ??
        sizeOf(subject) ?? { w: 4, h: 3 };
      return { ...contain(natural, area), media, corner: 0 };
    }
    return {
      ...(sizeOf(subject) ?? contain({ w: 4, h: 3 }, area)),
      media,
      corner,
    };
  };

  const measure = () => {
    const box = areaRef.current?.getBoundingClientRect();
    const screen = root.current;
    if (box === undefined || screen === null) return;
    const area = { x: box.x, y: box.y, w: box.width, h: box.height };
    const next: Frame = {
      area,
      width: screen.clientWidth,
      bases: new Map(near.map((n) => [n, baseOf(n, area)])),
    };
    if (sameFrame(latest.current, next)) return;
    latest.current = next;
    setFrame(next);
  };
  // After every render, and whenever a picture loads or the screen changes size.
  useLayoutEffect(measure);

  const area = (): Box => latest.current?.area ?? { x: 0, y: 0, w: 1, h: 1 };
  const base = (n = at): Base =>
    latest.current?.bases.get(n) ?? { w: 1, h: 1, media: false, corner: 0 };
  const centre = (): Point => {
    const box = area();
    return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  };

  // 2. Moving the shown item.
  const now = (): Place => ({
    scale: scale.get(),
    turn: turn.get(),
    x: x.get(),
    y: y.get(),
  });
  const jump = (place: Place) => {
    scale.jump(place.scale);
    turn.jump(place.turn);
    x.jump(place.x);
    y.jump(place.y);
  };
  const set = (place: Place) => {
    for (const [value, to] of [
      [scale, place.scale],
      [turn, place.turn],
      [x, place.x],
      [y, place.y],
    ] as const) {
      value.stop();
      value.set(to);
    }
  };
  /** Springs a value there, carrying on from how fast it moves now; at once under reduced motion. */
  const spring = (value: MotionValue<number>, to: number) => {
    if (reduced) return value.jump(to);
    return animate(value, to, SPRING);
  };
  const go = (place: Place) =>
    Promise.all([
      spring(scale, place.scale),
      spring(turn, place.turn),
      spring(x, place.x),
      spring(y, place.y),
    ]);
  /** Says whether it is moved and zoomed, for Reset and the cursor, once it is going to rest. */
  const note = (place: Place) => {
    setMoved(isMoved(place, base(), area()));
    setZoomed(isZoomed(place, base(), area()));
  };

  const canStep = (by: -1 | 1) => at + by >= 0 && at + by < count;
  const settle = (fling?: Point) => {
    if (leaving.current) return;
    const from = now();
    const to = settled(
      {
        ...from,
        x: from.x + (fling?.x ?? 0) * MOMENTUM,
        y: from.y + (fling?.y ?? 0) * MOMENTUM,
      },
      base(),
      area(),
    );
    void go(to);
    void spring(track, 0);
    void spring(backdrop, 1);
    note(to);
  };
  /** How fast a swipe let the row go, in px/s, for the slide that follows it. */
  const flung = useRef<number | null>(null);
  /**
   * To the item before or after, at once: it is the one shown from now,
   * and the row slides it into the middle from wherever it is, as fast
   * as `speed`, or as it is going.
   */
  const step = (by: -1 | 1, speed?: number) => {
    if (leaving.current) return;
    if (!canStep(by)) return settle();
    flung.current = speed ?? null;
    onIndexChange(at + by);
  };
  /** Scaled by `ratio` about `point`, in viewport px, and kept where it may rest. */
  const zoomAt = (point: Point, ratio: number) =>
    settled(
      about(now(), ratio, 0, {
        x: point.x - centre().x,
        y: point.y - centre().y,
      }),
      base(),
      area(),
    );
  const toggleZoom = (point: Point) => {
    const from = now();
    const fit = fitScale(base(), area(), from.turn);
    const to = isZoomed(from, base(), area())
      ? fitted(base(), area(), Math.round(from.turn / 90) * 90)
      : zoomAt(point, (fit * DOUBLE) / from.scale);
    void go(to);
    note(to);
  };
  /** Fitted, upright and in the middle again, turning back the short way. */
  const reset = () => {
    const to = fitted(base(), area(), Math.round(turn.get() / 360) * 360);
    void go(to);
    note(to);
  };

  // 3. Opening, moving to another item, and closing.
  useLayoutEffect(() => {
    measure();
    const rest = fitted(base(), area());
    const subject = subjectOf(itemAt(at));
    const box = visibleBox(subject);
    corner.jump(base().corner);
    if (box === null || reduced) {
      jump(rest);
      opacity.jump(0);
      void animate(opacity, 1, FADE);
      void animate(backdrop, 1, FADE);
      return;
    }
    const from = cover(box, base(), centre());
    jump(from.place);
    cropX.jump(from.crop.x);
    cropY.jump(from.crop.y);
    corner.jump(cornerOf(subject) / from.place.scale);
    void go(rest);
    void spring(cropX, 0);
    void spring(cropY, 0);
    void spring(corner, base().corner);
    void spring(backdrop, 1);
    // Once, as it opens.
  }, []);

  const arrived = useRef(at);
  useLayoutEffect(() => {
    const was = arrived.current;
    if (was === at) return;
    arrived.current = at;
    // The item left stays as it was, zoomed or turned, as it slides off,
    // and is fitted again once it is off the screen.
    const gone = { index: was, place: now() };
    setLeft(gone);
    const fit = () => setLeft((held) => (held === gone ? null : held));
    // The row is moved to stay where it is on the screen with the new
    // item in the middle, then slides home, as fast as it was going: a
    // swipe carries on, and quick presses chain.
    const by = at - was;
    const speed = flung.current ?? track.getVelocity();
    flung.current = null;
    if (Math.abs(by) === 1 && !reduced) {
      track.jump(track.get() + by * ((latest.current?.width ?? 0) + GAP));
      void animate(track, 0, { ...SPRING, velocity: speed }).then(fit);
    } else {
      track.jump(0);
      fit();
    }
    jump(fitted(base(), area()));
    cropX.jump(0);
    cropY.jump(0);
    corner.jump(base().corner);
    setMoved(false);
    setZoomed(false);
    // Its place on the page in view, behind the gallery, for it to fly back to.
    subjectOf(itemAt(at))?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant',
    });
  }, [at]);

  const leave = async () => {
    leaving.current = true;
    setClosing(true);
    const subject = subjectOf(itemAt(at));
    subject?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant',
    });
    const box = visibleBox(subject);
    if (box === null || reduced) {
      await Promise.all([
        animate(opacity, 0, FADE),
        animate(backdrop, 0, FADE),
        reduced ? null : animate(scale, scale.get() * 0.9, FADE),
      ]);
      return onClosed();
    }
    const to = cover(box, base(), centre());
    void go({ ...to.place, turn: Math.round(turn.get() / 360) * 360 });
    void spring(cropX, to.crop.x);
    void spring(cropY, to.crop.y);
    void spring(corner, cornerOf(subject) / to.place.scale);
    void spring(backdrop, 0);
    void spring(track, 0);
    // Home once it is over its place to the half pixel, not when the spring has crept the last of the way.
    await Promise.all([
      landed(x, to.place.x, 0.5),
      landed(y, to.place.y, 0.5),
      landed(
        scale,
        to.place.scale,
        (0.5 / Math.max(box.w, box.h)) * to.place.scale,
      ),
      landed(track, 0, 0.5),
    ]);
    onClosed();
  };
  useLayoutEffect(() => {
    if (index === null && !leaving.current) void leave();
  }, [index]);
  const close = () => onIndexChange(null);

  // 4. The controls, shown while it is being used.
  const [shown, setShown] = useState(true);
  const shownNow = useRef(true);
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const holding = useRef(false);
  const showControls = (next: boolean) => {
    shownNow.current = next;
    setShown(next);
    clearTimeout(idle.current);
    if (next)
      idle.current = setTimeout(() => {
        if (!holding.current) showControls(false);
      }, IDLE_MS);
  };
  useEffect(() => {
    showControls(true);
    return () => clearTimeout(idle.current);
  }, []);
  const hidden = !shown || closing ? '' : undefined;
  /** The pointer or focus on the controls keeps them up. */
  const hold = {
    onPointerEnter: () => {
      holding.current = true;
      showControls(true);
    },
    onPointerLeave: () => {
      holding.current = false;
      showControls(true);
    },
    onFocus: () => showControls(true),
  };

  // 5. Touches, the wheel, a mouse and the keys.
  const stage: Stage = {
    now,
    base: () => base(),
    area,
    canStep,
    set,
    slide: (offset) => {
      track.stop();
      track.set(offset);
    },
    fade: (to) => {
      backdrop.stop();
      backdrop.set(to);
    },
    settle,
    step,
    interrupt: () => {
      // A slide still under way ends where it is going.
      if (!track.isAnimating()) return;
      track.jump(0);
      setLeft(null);
    },
    close,
    toggleZoom,
    controlsShown: () => shownNow.current,
    showControls,
  };
  useTouch(stage, !closing);

  // The wheel, or a trackpad's pinch, which comes as a wheel with Ctrl.
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (leaving.current) return;
    const lines = event.deltaMode === 1 ? 16 : 1;
    const factor = Math.exp(
      (-event.deltaY * lines) / (event.ctrlKey ? 100 : 400),
    );
    const from = now();
    const fit = fitScale(base(), area(), from.turn);
    const next = clamp(from.scale * factor, fit, fit * MAX_ZOOM);
    const to = zoomAt(
      { x: event.clientX, y: event.clientY },
      next / from.scale,
    );
    set(to);
    note(to);
  };
  // The screen changed size: fitted again, or kept where it may rest.
  const onResize = () => {
    measure();
    if (leaving.current) return;
    if (moved) settle();
    else jump(fitted(base(), area()));
  };

  // Listened to once, each calling the handler of the latest render.
  const handlers = useRef({ measure, onWheel, onResize });
  handlers.current = { measure, onWheel, onResize };
  useEffect(() => {
    const screen = root.current;
    if (screen === null) return;
    const loaded = () => handlers.current.measure();
    const wheeled = (event: WheelEvent) => handlers.current.onWheel(event);
    let first = true;
    const watch = new ResizeObserver(() => {
      // It reports once as it starts watching, while the item is still flying in.
      if (!first) handlers.current.onResize();
      first = false;
    });
    watch.observe(screen);
    screen.addEventListener('load', loaded, true);
    screen.addEventListener('loadedmetadata', loaded, true);
    screen.addEventListener('wheel', wheeled, { passive: false });
    return () => {
      watch.disconnect();
      screen.removeEventListener('load', loaded, true);
      screen.removeEventListener('loadedmetadata', loaded, true);
      screen.removeEventListener('wheel', wheeled);
    };
  }, []);

  const press = useRef<{
    readonly id: number;
    readonly at: Point;
    readonly from: Place;
    dragged: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  /** Where a click hid the controls: a mouse moving off from there shows them again. */
  const hiddenAt = useRef<Point | null>(null);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    press.current = {
      id: event.pointerId,
      at: { x: event.clientX, y: event.clientY },
      from: now(),
      dragged: false,
    };
    if (zoomed) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const point = { x: event.clientX, y: event.clientY };
    const from = hiddenAt.current;
    if (
      press.current === null &&
      (from === null || Math.hypot(point.x - from.x, point.y - from.y) > 24)
    ) {
      hiddenAt.current = null;
      showControls(true);
    }
    const held = press.current;
    if (held === null || held.id !== event.pointerId) return;
    const dx = point.x - held.at.x;
    const dy = point.y - held.at.y;
    if (Math.hypot(dx, dy) > CLICK_PX) held.dragged = true;
    if (zoomed && held.dragged)
      set(
        settled(
          { ...held.from, x: held.from.x + dx, y: held.from.y + dy },
          base(),
          area(),
        ),
      );
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const held = press.current;
    if (held === null || held.id !== event.pointerId) return;
    press.current = null;
    setDragging(false);
    if (held.dragged) return note(now());
    // A click shows or hides the controls; a touch's tap is `touch.ts`'s.
    hiddenAt.current = shownNow.current ? held.at : null;
    showControls(!shownNow.current);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'ArrowRight') step(1);
    else if (event.key === 'ArrowLeft') step(-1);
    else return;
    event.preventDefault();
    showControls(true);
  };

  return (
    <div
      ref={root}
      tabIndex={-1}
      data-slot="gallery-screen"
      className={SCREEN_CLASS}
      onKeyDown={onKeyDown}
    >
      <motion.div
        aria-hidden="true"
        className={BACKDROP_CLASS}
        style={{ opacity: backdrop }}
      />
      <div
        data-slot="gallery-stage"
        data-zoomed={zoomed ? '' : undefined}
        data-dragging={dragging ? '' : undefined}
        data-hidden={hidden}
        className={STAGE_CLASS}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={areaRef} className={AREA_CLASS}>
          <motion.div className={TRACK_CLASS} style={{ x: track }}>
            {near.map((n) => {
              const size = frame?.bases.get(n);
              const shownHere = n === at;
              return (
                <div
                  key={n}
                  data-slot="gallery-slide"
                  data-shown={shownHere ? '' : undefined}
                  aria-hidden={shownHere ? undefined : true}
                  className={SLIDE_CLASS}
                  style={{
                    width: size?.w ?? 0,
                    height: size?.h ?? 0,
                    marginLeft: -(size?.w ?? 0) / 2,
                    marginTop: -(size?.h ?? 0) / 2,
                    translate: `${(n - at) * ((frame?.width ?? 0) + GAP)}px 0`,
                  }}
                >
                  <motion.div
                    className={VIEW_CLASS}
                    style={
                      shownHere
                        ? { scale, rotate: turn, x, y, clipPath, opacity }
                        : {
                            ...(left?.index === n
                              ? { ...left.place, rotate: left.place.turn }
                              : {
                                  scale:
                                    size === undefined || frame === null
                                      ? 1
                                      : fitScale(size, frame.area),
                                  rotate: 0,
                                  x: 0,
                                  y: 0,
                                }),
                            clipPath: `inset(0px round ${size?.corner ?? 0}px)`,
                          }
                    }
                  >
                    <div ref={slotRef(n)} inert className={SLOT_CLASS} />
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
        </div>
      </div>

      <div
        data-zone-gesture="disabled"
        data-hidden={hidden}
        className={TOP_CLASS}
        {...hold}
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Reset"
          disabled={!moved}
          onClick={reset}
          className={BUTTON_CLASS}
        >
          <RotateCcwIcon aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={close}
          className={BUTTON_CLASS}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>

      <div
        data-zone-gesture="disabled"
        data-hidden={hidden}
        className={BOTTOM_CLASS}
        {...hold}
      >
        <div ref={onCaptionSlot} className={CAPTION_CLASS} />
        {count > 1 ? (
          <p aria-live="polite" className={COUNT_CLASS}>
            {at + 1} of {count}
          </p>
        ) : null}
      </div>

      {canStep(-1) ? (
        <div
          data-zone-gesture="disabled"
          data-hidden={hidden}
          className={PREVIOUS_CLASS}
          {...hold}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous"
            onClick={() => step(-1)}
            className={BUTTON_CLASS}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      {canStep(1) ? (
        <div
          data-zone-gesture="disabled"
          data-hidden={hidden}
          className={NEXT_CLASS}
          {...hold}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next"
            onClick={() => step(1)}
            className={BUTTON_CLASS}
          >
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Resolves once `value` is within `within` of `to`, as it moves there. */
const landed = (value: MotionValue<number>, to: number, within: number) =>
  new Promise<void>((resolve) => {
    if (Math.abs(value.get() - to) <= within) return resolve();
    const stop = value.on('change', (now) => {
      if (Math.abs(now - to) > within) return;
      stop();
      resolve();
    });
  });

/**
 * What an item shows on the page: its one child, when it has exactly
 * one, so the item's own padding never counts; otherwise the item.
 */
const subjectOf = (item: HTMLElement | undefined): HTMLElement | undefined =>
  item !== undefined &&
  item.childElementCount === 1 &&
  item.firstElementChild instanceof HTMLElement
    ? item.firstElementChild
    : item;

const isMedia = (element: Element | null | undefined): boolean =>
  element instanceof HTMLImageElement || element instanceof HTMLVideoElement;

/** A picture's own size, once it has loaded. */
const naturalOf = (element: Element | null | undefined): Size | undefined => {
  if (element instanceof HTMLImageElement && element.naturalWidth > 0)
    return { w: element.naturalWidth, h: element.naturalHeight };
  if (element instanceof HTMLVideoElement && element.videoWidth > 0)
    return { w: element.videoWidth, h: element.videoHeight };
  return undefined;
};

/** Its laid-out size, before any transform; none while it takes no room. */
const sizeOf = (element: HTMLElement | undefined): Size | undefined =>
  element !== undefined && element.offsetWidth > 0 && element.offsetHeight > 0
    ? { w: element.offsetWidth, h: element.offsetHeight }
    : undefined;

/** How round its corners are, in px. */
const cornerOf = (element: HTMLElement | undefined): number =>
  element === undefined
    ? 0
    : Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;

/** Where it is on the screen, if it takes room and some of it is in view. */
const visibleBox = (element: HTMLElement | undefined): Box | null => {
  if (element === undefined || !element.isConnected) return null;
  const box = element.getBoundingClientRect();
  const inView =
    box.width > 0 &&
    box.height > 0 &&
    box.bottom > 0 &&
    box.right > 0 &&
    box.top < innerHeight &&
    box.left < innerWidth;
  return inView ? { x: box.x, y: box.y, w: box.width, h: box.height } : null;
};

const sameFrame = (a: Frame | null, b: Frame): boolean =>
  a !== null &&
  a.width === b.width &&
  a.area.x === b.area.x &&
  a.area.y === b.area.y &&
  a.area.w === b.area.w &&
  a.area.h === b.area.h &&
  a.bases.size === b.bases.size &&
  [...b.bases].every(([n, size]) => {
    const was = a.bases.get(n);
    return (
      was !== undefined &&
      was.w === size.w &&
      was.h === size.h &&
      was.media === size.media &&
      was.corner === size.corner
    );
  });
