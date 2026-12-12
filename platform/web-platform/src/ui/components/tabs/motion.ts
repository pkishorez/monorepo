import { DURATIONS } from '../../foundations/index.ts';
import { createKeep } from './keep.ts';

export type Select = (value: string, event: Event) => void;

export type TabsMotion = {
  readonly bindList: (list: HTMLElement, indicator: HTMLElement) => () => void;
  readonly bindPanels: (panels: HTMLElement) => () => void;
  readonly show: (value: string | null) => void;
  select: Select;
};

type Box = { readonly left: number; readonly width: number };

type Move = {
  readonly from: number;
  readonly start: number;
  readonly to?: number;
};

const MAX_FADE_PX = 24;

const REST_MS = 150;

const DRAG_START_PX = 8;

const FLICK_LOOKAHEAD_MS = 120;

const STILL_BEFORE_LIFT_MS = 60;

const FLICK_PX_PER_MS = 0.3;

const GESTURE_ZONE_ATTRIBUTE = 'data-zone-gesture';

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

const valueOf = (element: HTMLElement) => element.dataset['value'];

const SETTLE_MS = DURATIONS.find((duration) => duration.title === 'Float')!.ms;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function createTabsMotion(): TabsMotion {
  let list: HTMLElement | null = null;
  let indicator: HTMLElement | null = null;
  let viewport: HTMLElement | null = null;
  let value: string | null = null;
  let shown = false;
  let settling = true;
  let rest: number | undefined;
  let move: Move | null = null;
  let gliding: (() => void) | undefined;
  let holding = false;

  const tabs = (): HTMLElement[] =>
    list === null
      ? []
      : [...list.querySelectorAll<HTMLElement>('[role="tab"]')].filter(
          (tab) => tab.closest('[role="tablist"]') === list,
        );

  const panels = (): HTMLElement[] =>
    viewport === null
      ? []
      : [...viewport.children].filter(
          (child): child is HTMLElement =>
            child instanceof HTMLElement &&
            child.getAttribute('role') === 'tabpanel',
        );

  let landed: number | undefined;
  const keep = createKeep({
    row: () => list?.closest<HTMLElement>('[data-slot="tabs-top"]') ?? null,
    viewport: () => viewport,
    panels,
  });

  const rtl = () =>
    viewport !== null && getComputedStyle(viewport).direction === 'rtl';

  const position = (): number | undefined => {
    if (viewport === null || viewport.clientWidth === 0) return undefined;
    const left = viewport.scrollLeft * (rtl() ? -1 : 1);
    return left / viewport.clientWidth;
  };

  let dragAt: number | undefined;
  let releasing = false;
  let released: ReturnType<typeof setTimeout> | undefined;

  const weights = (
    all: HTMLElement[],
    at: number | undefined,
  ): Map<HTMLElement, number> => {
    const lit = new Map<HTMLElement, number>();
    if (at === undefined) {
      const selected = all.find((tab) => valueOf(tab) === value);
      if (selected !== undefined) lit.set(selected, 1);
      return lit;
    }
    const items = panels();
    if (dragAt !== undefined || items.length === 0) {
      all.forEach((tab, index) => {
        const weight = Math.max(0, 1 - Math.abs(index - at));
        if (weight > 0) lit.set(tab, weight);
      });
      return lit;
    }
    items.forEach((panel, index) => {
      const weight = Math.max(0, 1 - Math.abs(index - at));
      const tab = all.find((each) => valueOf(each) === valueOf(panel));
      if (tab !== undefined && weight > 0) lit.set(tab, weight);
    });
    return lit;
  };

  const boxOf = (lit: Map<HTMLElement, number>): Box | undefined => {
    let left = 0;
    let width = 0;
    let total = 0;
    for (const [tab, weight] of lit) {
      left += tab.offsetLeft * weight;
      width += tab.offsetWidth * weight;
      total += weight;
    }
    return total === 0
      ? undefined
      : { left: left / total, width: width / total };
  };

  const middle = (box: Box) => {
    if (list === null) return 0;
    const to = box.left + box.width / 2 - list.clientWidth / 2;
    return Math.min(Math.max(to, 0), list.scrollWidth - list.clientWidth);
  };

  const endFor = (index: number): number | undefined => {
    const panel = panels()[index];
    if (panel === undefined) return undefined;
    const tab = tabs().find((each) => valueOf(each) === valueOf(panel));
    return tab === undefined
      ? undefined
      : middle({ left: tab.offsetLeft, width: tab.offsetWidth });
  };

  const overflows = () => {
    if (list === null || list.scrollWidth - list.clientWidth <= 1) return false;
    const all = tabs();
    if (all.length === 0) return true;
    const start = Math.min(...all.map((tab) => tab.offsetLeft));
    const end = Math.max(...all.map((tab) => tab.offsetLeft + tab.offsetWidth));
    return end - start - list.clientWidth > 1;
  };

  const scrollRow = (to: number, behavior: ScrollBehavior) => {
    if (list === null || Math.abs(to - list.scrollLeft) < 0.5) return;
    if (behavior === 'instant') list.scrollLeft = to;
    else list.scrollTo({ left: to, behavior });
  };

  const targetOf = ({ from, to }: Move, at: number) =>
    to ?? Math.round(from) + Math.sign(at - from);

  const follow = (at: number) => {
    if (list === null || !overflows() || rest === undefined) return;
    if (move === null) {
      if (Math.abs(at - rest) < 0.001) return;
      move = { from: rest, start: list.scrollLeft };
    }
    for (;;) {
      const target = targetOf(move, at);
      if (move.to !== undefined || target === move.from) break;
      if (Math.abs(at - move.from) <= Math.abs(target - move.from)) break;
      move = { from: target, start: endFor(target) ?? list.scrollLeft };
    }
    const { from, start, to } = move;
    const target = targetOf(move, at);
    const span = Math.abs(target - from);
    const end = endFor(target);
    if (span === 0 || end === undefined) return;
    const done = Math.min(1, Math.abs(at - from) / span);
    scrollRow(start + (end - start) * done, 'instant');
    if (to !== undefined && done === 1) {
      rest = to;
      move = null;
    }
  };

  const reveal = (index: number) => {
    const panel = panels()[index];
    if (list === null || panel === undefined || !overflows()) return;
    const tab = tabs().find((each) => valueOf(each) === valueOf(panel));
    if (tab === undefined) return;
    const from = list.scrollLeft;
    const inView =
      tab.offsetLeft >= from - 1 &&
      tab.offsetLeft + tab.offsetWidth <= from + list.clientWidth + 1;
    const end = endFor(index);
    if (!inView && end !== undefined)
      scrollRow(end, reducedMotion() ? 'instant' : 'smooth');
  };

  const fade = () => {
    if (list === null) return;
    const room = list.scrollWidth - list.clientWidth;
    const left =
      room <= 0
        ? 0
        : getComputedStyle(list).direction === 'rtl'
          ? room + list.scrollLeft
          : list.scrollLeft;
    const right = Math.max(0, room - left);
    const clamp = (px: number) => `${Math.min(MAX_FADE_PX, Math.max(0, px))}px`;
    list.style.setProperty('--tabs-fade-left', clamp(left));
    list.style.setProperty('--tabs-fade-right', clamp(right));
  };

  const clip = (all: HTMLElement[], box: Box | undefined) => {
    for (const tab of all) {
      const left = box === undefined ? 0 : box.left - tab.offsetLeft;
      const right =
        box === undefined
          ? tab.offsetWidth
          : tab.offsetLeft + tab.offsetWidth - (box.left + box.width);
      tab.style.setProperty('--tab-clip-left', `${left}px`);
      tab.style.setProperty('--tab-clip-right', `${right}px`);
    }
  };

  const place = () => {
    if (list === null || indicator === null) return;
    const all = tabs();
    const swiping = panels().length > 0;
    const scrubbing = dragAt !== undefined;
    const at = scrubbing ? dragAt : swiping ? position() : undefined;
    list.toggleAttribute(
      'data-tracking',
      settling || (scrubbing ? drag?.dragging === true && !releasing : swiping),
    );
    claim();
    const box = boxOf(weights(all, at));
    clip(all, box);
    if (box === undefined) {
      indicator.removeAttribute('data-visible');
    } else {
      indicator.style.translate = `${box.left}px 0`;
      indicator.style.width = `${box.width}px`;
      indicator.setAttribute('data-visible', '');
      if (at !== undefined && !scrubbing) follow(at);
    }
    fade();
  };

  const wake = () => {
    const at = position();
    if (at === undefined) return;
    panels().forEach((panel, index) => {
      panel.toggleAttribute('inert', Math.abs(index - at) >= 0.999);
    });
  };

  const scrollTo = (index: number, behavior: ScrollBehavior) => {
    if (viewport === null) return;
    const left = index * viewport.clientWidth * (rtl() ? -1 : 1);
    viewport.scrollTo?.({ left, behavior });
  };

  const slideTo = (index: number) => {
    if (viewport === null) return;
    gliding?.();
    const element = viewport;
    const to = index * element.clientWidth * (rtl() ? -1 : 1);
    let from: number | undefined;
    let start = 0;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('pointerdown', byMouse);
      element.style.removeProperty('scroll-snap-type');
      element.removeEventListener('wheel', stop);
      if (gliding === stop) gliding = undefined;
    };
    const byMouse = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') stop();
    };
    const step = (now: number) => {
      if (from === undefined) {
        from = element.scrollLeft;
        start = now;
      }
      const done = Math.min(1, (now - start) / SETTLE_MS);
      const landed = done === 1;
      element.scrollLeft = landed ? to : from + (to - from) * easeOut(done);
      if (!landed) {
        frame = requestAnimationFrame(step);
        return;
      }
      stop();
      settle(new Event('scrollend'));
    };
    element.style.setProperty('scroll-snap-type', 'none');
    element.scrollTo?.({ left: element.scrollLeft, behavior: 'instant' });
    element.addEventListener('pointerdown', byMouse, { passive: true });
    element.addEventListener('wheel', stop, { passive: true });
    gliding = stop;
    frame = requestAnimationFrame(step);
  };

  const glide = (index: number, at: number) => {
    rest = at;
    if (list !== null) {
      move = { from: at, start: list.scrollLeft, to: index };
    }
    if (reducedMotion()) scrollTo(index, 'instant');
    else slideTo(index);
  };

  const onPress = (event: Event) => {
    const tab = (event.target as Element | null)?.closest?.('[role="tab"]');
    if (
      !(tab instanceof HTMLElement) ||
      tab.closest('[role="tablist"]') !== list
    )
      return;
    const pressed = valueOf(tab);
    if (pressed === undefined || pressed !== value || gliding !== undefined)
      return;
    const index = panels().findIndex((panel) => valueOf(panel) === pressed);
    const at = position();
    if (index >= 0 && at !== undefined && Math.abs(at - index) > 0.01)
      glide(index, at);
  };

  const enabled = () =>
    tabs().filter(
      (tab) =>
        !tab.hasAttribute('data-disabled') &&
        tab.getAttribute('aria-disabled') !== 'true',
    );

  const draggable = () => !overflows() && enabled().length > 1;

  let claimed: boolean | undefined;
  const claim = () => {
    if (list === null) return;
    const can = draggable();
    if (can === claimed) return;
    claimed = can;
    list.toggleAttribute('data-draggable', can);
    if (can) {
      list.setAttribute(GESTURE_ZONE_ATTRIBUTE, 'disabled');
      list.style.touchAction = 'none';
    } else {
      list.removeAttribute(GESTURE_ZONE_ATTRIBUTE);
      list.style.removeProperty('touch-action');
    }
  };

  const release = (pointerId?: number) => {
    if (
      pointerId !== undefined &&
      list?.hasPointerCapture?.(pointerId) === true
    )
      list.releasePointerCapture(pointerId);
  };

  const tabsAt = (x: number): number => {
    if (list === null) return 0;
    const along = x - list.getBoundingClientRect().left + list.scrollLeft;
    const middles = tabs().map((tab) => tab.offsetLeft + tab.offsetWidth / 2);
    if (middles.length < 2) return 0;
    const last = middles.length - 2;
    let step = along < Math.min(middles[0]!, middles[1]!) ? 0 : last;
    for (let index = 0; index <= last; index++) {
      const a = middles[index]!;
      const b = middles[index + 1]!;
      if (along >= Math.min(a, b) && along <= Math.max(a, b)) {
        step = index;
        break;
      }
    }
    const a = middles[step]!;
    const b = middles[step + 1]!;
    return b === a ? step : step + (along - a) / (b - a);
  };

  const clampAt = (at: number): number => {
    const all = tabs();
    const open = enabled();
    const first = all.indexOf(open[0]!);
    const last = all.indexOf(open.at(-1)!);
    return Math.min(last, Math.max(first, at));
  };

  const nearest = (at: number): number => {
    const all = tabs();
    const open = enabled().map((tab) => all.indexOf(tab));
    return open.reduce((best, each) =>
      Math.abs(each - at) < Math.abs(best - at) ? each : best,
    );
  };

  let heading: number | undefined;

  const cut = (index: number) => {
    if (viewport === null) return;
    const tab = tabs()[index];
    const panel = panels().findIndex(
      (each) => tab !== undefined && valueOf(each) === valueOf(tab),
    );
    if (panel < 0) return;
    if (gliding !== undefined && heading === panel) return;
    const at = position();
    if (
      gliding === undefined &&
      at !== undefined &&
      Math.abs(at - panel) < 0.01
    )
      return;
    heading = panel;
    rest = panel;
    move = null;
    if (reducedMotion()) scrollTo(panel, 'instant');
    else slideTo(panel);
  };

  const drive = (at: number) => {
    dragAt = at;
    cut(nearest(at));
    place();
  };

  const letGo = (index: number) => {
    holding = false;
    releasing = true;
    clearTimeout(released);
    dragAt = index;
    cut(index);
    place();
    released = setTimeout(() => {
      released = undefined;
      dragAt = undefined;
      releasing = false;
      place();
    }, SETTLE_MS);
  };

  let drag: {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    dragging: boolean;
    at: number;
    time: number;
    speed: number;
  } | null = null;

  const onDragDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || !draggable()) return;
    gliding?.();
    clearTimeout(released);
    releasing = false;
    const at = clampAt(tabsAt(event.clientX));
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
      at,
      time: event.timeStamp,
      speed: 0,
    };
    holding = true;
    list?.setPointerCapture?.(event.pointerId);
    drive(at);
  };

  const onTouchMove = (event: TouchEvent) => {
    if (drag !== null && event.cancelable) event.preventDefault();
  };

  const abandon = (pointerId?: number) => {
    drag = null;
    release(pointerId);
    const back = tabs().findIndex((tab) => valueOf(tab) === value);
    if (back >= 0) letGo(back);
    else {
      holding = false;
      dragAt = undefined;
      place();
    }
  };

  const onDragMove = (event: PointerEvent) => {
    if (drag === null || event.pointerId !== drag.id || list === null) return;
    if (!drag.dragging) {
      if (Math.abs(event.clientX - drag.x) < DRAG_START_PX) return;
      drag.dragging = true;
    }
    const at = clampAt(tabsAt(event.clientX));
    const elapsed = Math.max(1, event.timeStamp - drag.time);
    drag.speed = (at - drag.at) / elapsed;
    drag.at = at;
    drag.time = event.timeStamp;
    drive(at);
  };

  const onDragEnd = (event: PointerEvent) => {
    if (drag === null || event.pointerId !== drag.id) return;
    if (event.type === 'pointercancel') {
      abandon(event.pointerId);
      return;
    }
    const ended = drag;
    drag = null;
    release(event.pointerId);
    const all = tabs();
    let index: number;
    if (ended.dragging) {
      const moving = event.timeStamp - ended.time < STILL_BEFORE_LIFT_MS;
      const ahead = ended.at + (moving ? ended.speed * FLICK_LOOKAHEAD_MS : 0);
      index = nearest(
        clampAt(
          Math.max(
            Math.floor(ended.at),
            Math.min(Math.ceil(ended.at), Math.round(ahead)),
          ),
        ),
      );
    } else {
      const under = all[Math.round(tabsAt(event.clientX))];
      const open = under !== undefined && enabled().includes(under);
      index = open
        ? all.indexOf(under)
        : all.findIndex((tab) => valueOf(tab) === value);
    }
    const tab = all[index];
    if (tab === undefined) {
      abandon();
      return;
    }
    letGo(index);
    const next = valueOf(tab);
    if (next !== undefined && next !== value) motion.select(next, event);
  };

  const settle = (event: Event) => {
    if (gliding !== undefined || holding) return;
    const at = position();
    if (at === undefined) return;
    rest = at;
    move = null;
    landed = Math.round(at);
    keep.land(landed);
    reveal(landed);
    const panel = panels()[Math.round(at)];
    const next = panel === undefined ? undefined : valueOf(panel);
    if (next !== undefined && next !== value) motion.select(next, event);
  };

  const motion: TabsMotion = {
    select: () => undefined,

    bindList(element, mark) {
      list = element;
      indicator = mark;
      const resize =
        typeof ResizeObserver === 'undefined'
          ? undefined
          : new ResizeObserver(() => place());
      resize?.observe(element);
      element.addEventListener('scroll', fade, { passive: true });
      element.addEventListener('click', onPress);
      element.addEventListener('pointerdown', onDragDown);
      element.addEventListener('pointermove', onDragMove);
      element.addEventListener('pointerup', onDragEnd);
      element.addEventListener('pointercancel', onDragEnd);
      element.addEventListener('touchmove', onTouchMove, { passive: false });
      place();
      return () => {
        resize?.disconnect();
        element.removeEventListener('scroll', fade);
        element.removeEventListener('click', onPress);
        element.removeEventListener('pointerdown', onDragDown);
        element.removeEventListener('pointermove', onDragMove);
        element.removeEventListener('pointerup', onDragEnd);
        element.removeEventListener('pointercancel', onDragEnd);
        element.removeEventListener('touchmove', onTouchMove);
        clearTimeout(released);
        element.removeAttribute('data-draggable');
        element.removeAttribute(GESTURE_ZONE_ATTRIBUTE);
        element.style.removeProperty('touch-action');
        claimed = undefined;
        if (list === element) list = indicator = null;
      };
    },

    bindPanels(element) {
      viewport = element;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const native = 'onscrollend' in element;
      const onScroll = (event: Event) => {
        const at = position() ?? landed;
        if (
          landed !== undefined &&
          at !== undefined &&
          Math.abs(at - landed) > 0.001
        )
          keep.leave(landed);
        place();
        wake();
        clearTimeout(timer);
        timer = setTimeout(() => settle(event), REST_MS);
      };
      let swipe: {
        readonly id: number;
        x: number;
        readonly y: number;
        dragging: boolean;
        left: number;
        last: number;
        time: number;
        speed: number;
      } | null = null;
      const onDown = (event: TouchEvent) => {
        holding = true;
        if (swipe?.dragging === true) return;
        const finger = event.touches[0];
        swipe =
          event.touches.length !== 1 || finger === undefined
            ? null
            : {
                id: finger.identifier,
                x: finger.clientX,
                y: finger.clientY,
                dragging: false,
                left: 0,
                last: finger.clientX,
                time: event.timeStamp,
                speed: 0,
              };
      };
      const onMove = (event: TouchEvent) => {
        const id = swipe?.id;
        const finger = [...event.changedTouches].find(
          (each) => each.identifier === id,
        );
        if (swipe === null || finger === undefined) return;
        if (!swipe.dragging) {
          const across = Math.abs(finger.clientX - swipe.x);
          const down = Math.abs(finger.clientY - swipe.y);
          if (Math.max(across, down) < DRAG_START_PX) return;
          const room = element.scrollWidth - element.clientWidth;
          const left = Math.abs(element.scrollLeft);
          const back = finger.clientX > swipe.x !== rtl();
          if (down >= across || (back ? left <= 0 : left >= room - 1)) {
            swipe = null;
            return;
          }
          gliding?.();
          rest = position();
          move = null;
          swipe.dragging = true;
          swipe.x = swipe.last = finger.clientX;
          swipe.left = element.scrollLeft;
          element.style.setProperty('scroll-snap-type', 'none');
        }
        if (event.cancelable) event.preventDefault();
        const room = element.scrollWidth - element.clientWidth;
        const [low, high] = rtl() ? [-room, 0] : [0, room];
        const left = swipe.left - (finger.clientX - swipe.x);
        element.scrollLeft = Math.min(high, Math.max(low, left));
        swipe.speed =
          (finger.clientX - swipe.last) /
          Math.max(1, event.timeStamp - swipe.time);
        swipe.last = finger.clientX;
        swipe.time = event.timeStamp;
      };
      const letGoOf = (event: TouchEvent) => {
        const ended = swipe;
        swipe = null;
        const at = position();
        if (ended === null || !ended.dragging || at === undefined) return false;
        const moving = event.timeStamp - ended.time < STILL_BEFORE_LIFT_MS;
        const flick = moving && Math.abs(ended.speed) > FLICK_PX_PER_MS;
        const ahead = ended.speed * (rtl() ? 1 : -1) > 0;
        const index = Math.min(
          panels().length - 1,
          Math.max(
            0,
            flick ? (ahead ? Math.ceil(at) : Math.floor(at)) : Math.round(at),
          ),
        );
        if (Math.abs(at - index) < 0.001) {
          element.style.removeProperty('scroll-snap-type');
          settle(event);
        } else glide(index, at);
        return true;
      };
      const onUp = (event: TouchEvent) => {
        if (event.touches.length > 0) return;
        holding = false;
        clearTimeout(timer);
        if (!letGoOf(event)) timer = setTimeout(() => settle(event), REST_MS);
      };
      element.addEventListener('scroll', onScroll, { passive: true });
      element.addEventListener('touchstart', onDown, { passive: true });
      element.addEventListener('touchmove', onMove, { passive: false });
      element.addEventListener('touchend', onUp, { passive: true });
      element.addEventListener('touchcancel', onUp, { passive: true });
      if (native) element.addEventListener('scrollend', settle);
      const resize =
        typeof ResizeObserver === 'undefined'
          ? undefined
          : new ResizeObserver(() => {
              const index = panels().findIndex(
                (panel) => valueOf(panel) === value,
              );
              if (index >= 0) {
                rest = landed = index;
                keep.land(index);
                scrollTo(index, 'instant');
              }
              place();
            });
      resize?.observe(element);
      const guard = new MutationObserver(wake);
      guard.observe(element, { subtree: true, attributeFilter: ['inert'] });
      return () => {
        clearTimeout(timer);
        resize?.disconnect();
        guard.disconnect();
        element.removeEventListener('scroll', onScroll);
        element.removeEventListener('touchstart', onDown);
        element.removeEventListener('touchmove', onMove);
        element.removeEventListener('touchend', onUp);
        element.removeEventListener('touchcancel', onUp);
        holding = false;
        element.removeEventListener('scrollend', settle);
        if (viewport === element) viewport = null;
      };
    },

    show(next) {
      const first = !shown;
      shown = true;
      value = next;
      const target = dragAt === undefined ? undefined : tabs()[dragAt];
      const landing =
        releasing && target !== undefined && valueOf(target) === next;
      if (!landing) {
        clearTimeout(released);
        dragAt = undefined;
        releasing = false;
      }
      const behavior: ScrollBehavior =
        first || reducedMotion() ? 'instant' : 'smooth';
      const index = panels().findIndex((panel) => valueOf(panel) === next);
      const at = position();
      if (index >= 0) {
        if (first) {
          rest = landed = index;
          scrollTo(index, 'instant');
        } else if (
          !landing &&
          at !== undefined &&
          Math.abs(at - index) > 0.01
        ) {
          glide(index, at);
        }
      }
      place();
      const tab = tabs().find((each) => valueOf(each) === next);
      if (tab !== undefined && (first || index < 0)) {
        scrollRow(
          middle({ left: tab.offsetLeft, width: tab.offsetWidth }),
          behavior,
        );
      }
      if (settling && list !== null) {
        requestAnimationFrame(() => {
          settling = false;
          place();
        });
      }
    },
  };

  return motion;
}
