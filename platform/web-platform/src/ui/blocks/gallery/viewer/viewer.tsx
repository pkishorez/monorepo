import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCwSquareIcon,
  Undo2Icon,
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
  EDGE_CLASS,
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
  covers,
  fitScale,
  fitted,
  isMoved,
  isZoomed,
  settled,
} from './place.ts';
import type { Box, Place, Point, Size } from './place.ts';
import { useTouch } from './touch.ts';
import type { Stage } from './touch.ts';

const IDLE_MS = 3000;
const GAP = 24;
const DOUBLE = 2.5;
const MOMENTUM = 0.25;
const CLICK_PX = 4;
const MEDIA_CORNER = 8;

const FADE = {
  duration: 0.2,
  ease: [...EASINGS[0].curve] as [number, number, number, number],
};

type Base = Size & { readonly media: boolean; readonly corner: number };

type Frame = {
  readonly area: Box;
  readonly width: number;
  readonly bases: ReadonlyMap<number, Base>;
};

export type ViewerProps = {
  readonly count: number;
  readonly index: number | null;
  readonly itemAt: (index: number) => HTMLElement | undefined;
  readonly onIndexChange: (index: number | null) => void;
  readonly onClosed: () => void;
  readonly onSlot: (index: number, slot: HTMLElement | null) => void;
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
  const [left, setLeft] = useState<{
    readonly index: number;
    readonly place: Place;
  } | null>(null);
  const [moved, setMoved] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const scale = useMotionValue(1);
  const turn = useMotionValue(0);
  const facing = useRef(0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const cropX = useMotionValue(0);
  const cropY = useMotionValue(0);
  const corner = useMotionValue(0);
  const opacity = useMotionValue(1);
  const clipPath = useMotionTemplate`inset(${cropY}px ${cropX}px round ${corner}px)`;
  const backdrop = useMotionValue(0);
  const track = useMotionValue(0);

  const slots = useRef(new Map<number, HTMLElement>());
  const slotRefs = useRef(
    new Map<number, (slot: HTMLElement | null) => void>(),
  );
  const report = useRef(onSlot);
  report.current = onSlot;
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
      return { ...contain(natural, area), media, corner: MEDIA_CORNER };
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

  const area = (): Box => latest.current?.area ?? { x: 0, y: 0, w: 1, h: 1 };
  const base = (n = at): Base =>
    latest.current?.bases.get(n) ?? { w: 1, h: 1, media: false, corner: 0 };
  const centre = (): Point => {
    const box = area();
    return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  };

  const now = (): Place => ({
    scale: scale.get(),
    turn: facing.current,
    x: x.get(),
    y: y.get(),
  });
  const jump = (place: Place) => {
    scale.jump(place.scale);
    facing.current = place.turn;
    turn.jump(place.turn);
    x.jump(place.x);
    y.jump(place.y);
  };
  const set = (place: Place) => {
    for (const [value, to] of [
      [scale, place.scale],
      [x, place.x],
      [y, place.y],
    ] as const) {
      value.stop();
      value.set(to);
    }
  };
  const spring = (value: MotionValue<number>, to: number) => {
    if (reduced) return value.jump(to);
    return animate(value, to, SPRING);
  };
  const go = (place: Place) => {
    facing.current = place.turn;
    void spring(scale, place.scale);
    void spring(turn, place.turn);
    void spring(x, place.x);
    void spring(y, place.y);
  };
  const remeasure = () => {
    const was = latest.current?.bases.get(at);
    measure();
    const is = latest.current?.bases.get(at);
    if (was === undefined || is === undefined || leaving.current) return;
    if (was.w === is.w && was.h === is.h) return;
    const ratio = was.w / is.w;
    scale.jump(scale.get() * ratio);
    for (const [value, to] of [
      [cropX, 0],
      [cropY, 0],
      [corner, is.corner],
    ] as const) {
      value.jump(value.get() / ratio);
      void spring(value, to);
    }
    if (moved) settle();
    else go(fitted(is, area(), facing.current));
  };
  useLayoutEffect(remeasure);
  const note = (place: Place) => {
    setMoved(isMoved(place, base(), area()));
    setZoomed(isZoomed(place, base(), area()));
  };

  const isOutside = (at: Point) =>
    !covers({ x: at.x - centre().x, y: at.y - centre().y }, now(), base());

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
    go(to);
    void spring(track, 0);
    void spring(backdrop, 1);
    note(to);
  };
  const flung = useRef<number | null>(null);
  const step = (by: -1 | 1, speed?: number) => {
    if (leaving.current) return;
    if (!canStep(by)) return settle();
    flung.current = speed ?? null;
    onIndexChange(at + by);
  };
  const zoomAt = (point: Point, ratio: number) =>
    settled(
      about(now(), ratio, {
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
      ? fitted(base(), area(), from.turn)
      : zoomAt(point, (fit * DOUBLE) / from.scale);
    go(to);
    note(to);
  };
  const face = (degrees: number) => {
    const to = fitted(base(), area(), degrees);
    go(to);
    note(to);
  };
  const reset = () => face(upright(facing.current));
  const rotate = () => face(facing.current + 90);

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
    go(rest);
    void spring(cropX, 0);
    void spring(cropY, 0);
    void spring(corner, base().corner);
    void spring(backdrop, 1);
  }, []);

  const arrived = useRef(at);
  useLayoutEffect(() => {
    const was = arrived.current;
    if (was === at) return;
    arrived.current = at;
    const gone = { index: was, place: { ...now(), turn: turn.get() } };
    setLeft(gone);
    const fit = () => setLeft((held) => (held === gone ? null : held));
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
    go({ ...to.place, turn: upright(facing.current) });
    void spring(cropX, to.crop.x);
    void spring(cropY, to.crop.y);
    void spring(corner, cornerOf(subject) / to.place.scale);
    void spring(backdrop, 0);
    void spring(track, 0);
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
      if (!track.isAnimating()) return;
      track.jump(0);
      setLeft(null);
    },
    close,
    isOutside,
    toggleZoom,
    controlsShown: () => shownNow.current,
    showControls,
  };
  useTouch(stage, !closing);

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (leaving.current) return;
    const pxPerDelta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    const factor = Math.exp(
      (-event.deltaY * pxPerDelta) / (event.ctrlKey ? 100 : 400),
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
  const onResize = () => {
    measure();
    if (leaving.current) return;
    if (moved) settle();
    else jump(fitted(base(), area()));
  };

  const handlers = useRef({ remeasure, onWheel, onResize });
  handlers.current = { remeasure, onWheel, onResize };
  useEffect(() => {
    const screen = root.current;
    if (screen === null) return;
    const loaded = () => handlers.current.remeasure();
    const wheeled = (event: WheelEvent) => handlers.current.onWheel(event);
    let isInitialReport = true;
    const watch = new ResizeObserver(() => {
      if (!isInitialReport) handlers.current.onResize();
      isInitialReport = false;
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
    if (leaving.current) return;
    if (held.dragged) return note(now());
    if (isOutside(held.at)) return close();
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
                    {size?.media && (
                      <motion.div
                        aria-hidden
                        className={EDGE_CLASS}
                        style={{
                          borderRadius: shownHere ? corner : size.corner,
                        }}
                      />
                    )}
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
          <Undo2Icon aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Rotate"
          onClick={rotate}
          className={BUTTON_CLASS}
        >
          <RotateCwSquareIcon aria-hidden="true" />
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

const upright = (degrees: number): number => Math.round(degrees / 360) * 360;

const landed = (value: MotionValue<number>, to: number, within: number) =>
  new Promise<void>((resolve) => {
    if (Math.abs(value.get() - to) <= within) return resolve();
    const stop = value.on('change', (now) => {
      if (Math.abs(now - to) > within) return;
      stop();
      resolve();
    });
  });

const subjectOf = (item: HTMLElement | undefined): HTMLElement | undefined =>
  item !== undefined &&
  item.childElementCount === 1 &&
  item.firstElementChild instanceof HTMLElement
    ? item.firstElementChild
    : item;

const isMedia = (element: Element | null | undefined): boolean =>
  element instanceof HTMLImageElement || element instanceof HTMLVideoElement;

const naturalOf = (element: Element | null | undefined): Size | undefined => {
  if (element instanceof HTMLImageElement && element.naturalWidth > 0)
    return { w: element.naturalWidth, h: element.naturalHeight };
  if (element instanceof HTMLVideoElement && element.videoWidth > 0)
    return { w: element.videoWidth, h: element.videoHeight };
  return undefined;
};

const sizeOf = (element: HTMLElement | undefined): Size | undefined =>
  element !== undefined && element.offsetWidth > 0 && element.offsetHeight > 0
    ? { w: element.offsetWidth, h: element.offsetHeight }
    : undefined;

const cornerOf = (element: HTMLElement | undefined): number =>
  element === undefined
    ? 0
    : Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;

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
