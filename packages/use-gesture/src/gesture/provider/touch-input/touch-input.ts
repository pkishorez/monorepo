import { type Direction, directionOf } from './direction/index.ts';
import {
  isTextEntry,
  nativeScrollKeeps,
  zoneGestureOf,
} from './native-scroll.ts';

export type ZoneTree<Zone, Target> = {
  readonly zoneOf: (target: Target) => Zone | null;
  readonly parentOf: (zone: Zone) => Zone | null;
  readonly trapped: (zone: Zone) => boolean;
};

export type PointerSample<Target> = {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly t: number;
  readonly target: Target;
  readonly undecided?: boolean;
};

export type PointerSink<Target, Zone = unknown> = {
  readonly active: () => boolean;
  readonly down: (sample: PointerSample<Target>) => boolean;
  readonly move: (sample: PointerSample<Target>) => void;
  readonly up: (sample: PointerSample<Target>) => boolean;
  readonly cancelAll: (t: number) => void;
  readonly direction: () => Direction | undefined;
  readonly pick: (direction: Direction | undefined) =>
    | {
        readonly zone: Zone;
        readonly how: 'captures' | 'directions';
      }
    | undefined;
  readonly settle: (direction: Direction | undefined) => void;
  readonly claimsEdge: (
    point: { readonly x: number; readonly y: number },
    inward: Direction,
  ) => boolean;
};

export const ZONE_SELECTOR = '[data-slot="gesture-zone"]';

export const TRAPPED_ATTRIBUTE = 'data-trapped';

export const zoneOf = (target: EventTarget | null | undefined) =>
  target instanceof Element ? target.closest(ZONE_SELECTOR) : null;

export type Target = Element | null;

export const DOM_ZONES: ZoneTree<Element, Target> = {
  zoneOf,
  parentOf: (zone) => zoneOf(zone.parentElement),
  trapped: (zone) => zone.hasAttribute(TRAPPED_ATTRIBUTE),
};

const HELD_SELECTOR = '[data-held]';

const isHeld = (target: EventTarget | null) =>
  target instanceof Element && target.closest(HELD_SELECTOR) !== null;

const STYLE_ID = 'kui-gesture-zone';

export const EDGE_GUARD_PX = 24;

const INTERACTIVE =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';

export const guardsEdge = (
  target: EventTarget | null,
  x: number,
  width: number,
) =>
  (x <= EDGE_GUARD_PX || x >= width - EDGE_GUARD_PX) &&
  zoneOf(target) !== null &&
  zoneGestureOf(target) !== 'disabled' &&
  !(target instanceof Element && target.closest(INTERACTIVE) !== null);

const RULES = `${ZONE_SELECTOR} { touch-action: pan-x pan-y; }`;

const installStyle = (doc: Document) => {
  if (doc.getElementById(STYLE_ID) !== null) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = RULES;
  doc.head.appendChild(style);
};

const sampleOf = (event: PointerEvent): PointerSample<Target> => ({
  id: event.pointerId,
  x: event.clientX,
  y: event.clientY,
  t: event.timeStamp,
  target: event.target instanceof Element ? event.target : null,
});

const CLICK_WAIT_MS = 600;

const swallowNextClick = (win: Window) => {
  const stop = () => {
    win.removeEventListener('click', swallow, { capture: true });
    win.removeEventListener('pointerdown', stop, { capture: true });
    win.clearTimeout(timer);
  };
  const swallow = (event: Event) => {
    if (!event.isTrusted) return;
    event.preventDefault();
    event.stopPropagation();
    stop();
  };
  win.addEventListener('click', swallow, { capture: true });
  win.addEventListener('pointerdown', stop, { capture: true });
  const timer = win.setTimeout(stop, CLICK_WAIT_MS);
};

export const createTouchInput = (
  win: Window,
  sink: PointerSink<Target, Element>,
) => {
  const doc = win.document;
  const tracked = new Map<number, { touch: boolean; unwatch: () => void }>();
  const untrack = (id: number) => {
    const pointer = tracked.get(id);
    if (pointer === undefined) return false;
    pointer.unwatch();
    tracked.delete(id);
    return true;
  };
  const landed = new Map<number, { x: number; y: number }>();
  let owner: 'undecided' | 'zone' | 'browser' = 'undecided';
  let swallowing = false;

  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') return;
    if (owner === 'browser' || zoneGestureOf(event.target) === 'disabled') {
      return;
    }
    if (!sink.down(sampleOf(event))) return;
    const target = event.target;
    target?.addEventListener('pointerup', onUp as EventListener);
    target?.addEventListener('pointercancel', onCancel as EventListener);
    tracked.set(event.pointerId, {
      touch: event.pointerType === 'touch',
      unwatch: () => {
        target?.removeEventListener('pointerup', onUp as EventListener);
        target?.removeEventListener('pointercancel', onCancel as EventListener);
      },
    });
  };
  const onMove = (event: PointerEvent) => {
    if (!tracked.has(event.pointerId)) return;
    if (isHeld(event.target)) return onAway();
    const undecided = owner === 'undecided' && landed.size > 0;
    sink.move({ ...sampleOf(event), undecided });
  };
  const onUp = (event: PointerEvent) => {
    if (!untrack(event.pointerId)) return;
    if (!sink.up(sampleOf(event))) return;
    swallowNextClick(win);
    swallowing = true;
  };
  const onCancel = (event: PointerEvent) => {
    if (tracked.has(event.pointerId)) onAway();
  };
  const onAway = () => {
    for (const id of Array.from(tracked.keys())) untrack(id);
    sink.cancelAll(performance.now());
  };
  const onVisibility = () => {
    if (doc.visibilityState === 'hidden') onAway();
  };
  const onContextMenu = (event: Event) => {
    const pointerType = (event as Partial<PointerEvent>).pointerType;
    if (
      pointerType !== 'mouse' &&
      zoneOf(event.target) !== null &&
      !isTextEntry(event.target)
    ) {
      event.preventDefault();
    }
  };

  const onTouchStart = (event: TouchEvent) => {
    swallowing = false;
    const fingers = [...tracked.values()].filter((pointer) => pointer.touch);
    if (event.touches.length < fingers.length) onAway();
    for (const touch of event.changedTouches) {
      landed.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
      const { clientX: x, clientY: y } = touch;
      if (
        event.cancelable &&
        guardsEdge(touch.target, x, win.innerWidth) &&
        sink.claimsEdge({ x, y }, x <= EDGE_GUARD_PX ? 'right' : 'left')
      ) {
        event.preventDefault();
      }
    }
  };
  const decide = (event: TouchEvent) => {
    const touches = [...event.touches];
    const [touch] = touches;
    const start = touch && landed.get(touch.identifier);
    const dx = touch && start ? touch.clientX - start.x : 0;
    const dy = touch && start ? touch.clientY - start.y : 0;
    const direction = sink.direction() ?? directionOf(dx, dy);
    const taker = sink.pick(direction);
    const owner = ((): 'zone' | 'browser' => {
      if (touches.length !== 1 || touch === undefined) return 'zone';
      const zone = zoneOf(touch.target);
      if (zone === null) return 'zone';
      if (zoneGestureOf(touch.target) === 'enabled') return 'zone';
      if (taker?.how === 'captures') return 'zone';
      const upTo = taker?.zone ?? zone;
      if (nativeScrollKeeps(touch.target, upTo, dx, dy)) return 'browser';
      return taker === undefined ? 'browser' : 'zone';
    })();
    if (owner === 'zone') sink.settle(direction);
    return owner;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (!sink.active()) return;
    if (owner === 'undecided') {
      owner = decide(event);
      if (owner === 'browser') onAway();
    }
    if (owner === 'zone' && event.cancelable) event.preventDefault();
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (swallowing && event.type === 'touchend' && event.cancelable) {
      event.preventDefault();
    }
    swallowing = false;
    for (const touch of event.changedTouches) landed.delete(touch.identifier);
    if (event.touches.length === 0) {
      landed.clear();
      owner = 'undecided';
    }
  };
  const onSafariGesture = (event: Event) => event.preventDefault();

  return {
    start: () => {
      installStyle(doc);
      win.addEventListener('pointerdown', onDown, { capture: true });
      win.addEventListener('pointermove', onMove, { capture: true });
      win.addEventListener('pointerup', onUp, { capture: true });
      win.addEventListener('pointercancel', onCancel, { capture: true });
      win.addEventListener('contextmenu', onContextMenu, { capture: true });
      win.addEventListener('touchstart', onTouchStart, {
        capture: true,
        passive: false,
      });
      win.addEventListener('touchend', onTouchEnd, {
        capture: true,
        passive: false,
      });
      win.addEventListener('touchcancel', onTouchEnd, { capture: true });
      win.addEventListener('blur', onAway);
      doc.addEventListener('visibilitychange', onVisibility);
    },
    stop: () => {
      win.removeEventListener('pointerdown', onDown, { capture: true });
      win.removeEventListener('pointermove', onMove, { capture: true });
      win.removeEventListener('pointerup', onUp, { capture: true });
      win.removeEventListener('pointercancel', onCancel, { capture: true });
      win.removeEventListener('contextmenu', onContextMenu, { capture: true });
      win.removeEventListener('touchstart', onTouchStart, { capture: true });
      win.removeEventListener('touchend', onTouchEnd, { capture: true });
      win.removeEventListener('touchcancel', onTouchEnd, { capture: true });
      win.removeEventListener('blur', onAway);
      doc.removeEventListener('visibilitychange', onVisibility);
      onAway();
    },
    bindZone: (element: Element) => {
      element.addEventListener('touchmove', onTouchMove as EventListener, {
        passive: false,
      });
      element.addEventListener('gesturestart', onSafariGesture);
      return () => {
        element.removeEventListener('touchmove', onTouchMove as EventListener);
        element.removeEventListener('gesturestart', onSafariGesture);
      };
    },
  };
};

export type TouchInput = ReturnType<typeof createTouchInput>;
