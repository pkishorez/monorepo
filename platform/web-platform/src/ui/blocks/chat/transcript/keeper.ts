import {
  END,
  END_TOLERANCE_PX,
  holdAt,
  intend,
  messageAt,
  roomUnder,
  scrolled,
  scrollFor,
  topFor,
} from './hold.ts';
import type { Geometry, Held, Hold } from './hold.ts';
import { makeGlide } from './glide.ts';
import { stopMomentum } from './momentum.ts';
import { guessOf, isSameSpan, nextSpan, topsOf } from './window.ts';
import type { Span } from './window.ts';

const GUESSED_HEIGHT_PX = 160;
const KEPT_SCREENS = 3;
const IDLE_MS = 120;
const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
  'Tab',
]);

export interface Parts {
  readonly scroller: HTMLElement;
  readonly column: HTMLElement;
  readonly list: HTMLElement;
  readonly room: HTMLElement;
}

export interface Shown {
  readonly keys: ReadonlyArray<string>;
  readonly indexOf: ReadonlyMap<string, number>;
  readonly near: Span | null;
  readonly far: Span | null;
  readonly pinned: string | null | undefined;
  readonly hasOlder: boolean;
  readonly onOlder: (() => unknown) | undefined;
}

export interface Away {
  readonly isAway: boolean;
  readonly hasNew: boolean;
}

export interface Tell {
  readonly draw: (near: Span, far: Span) => void;
  readonly away: (away: Away) => void;
  readonly asking: (isAsking: boolean) => void;
}

const scaleOf = (element: HTMLElement) =>
  element.offsetHeight === 0
    ? 1
    : element.getBoundingClientRect().height / element.offsetHeight || 1;

const spaceIn = (row: HTMLElement) =>
  row.firstElementChild === null
    ? 0
    : row.firstElementChild.getBoundingClientRect().top -
      row.getBoundingClientRect().top;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

interface Measured {
  readonly parts: Parts;
  readonly shown: Shown;
  readonly scale: number;
}

export const makeKeeper = (heights: Map<string, number>, tell: Tell) => {
  let parts: Parts | null = null;
  let shown: Shown | null = null;
  let held: Held = { hold: END, guardedUntil: 0 };
  const spaces = new Map<string, number>();
  let view = 0;
  let guess = guessOf(heights, GUESSED_HEIGHT_PX);
  let drift = 0;
  let tops = topsOf([], heights, guess);
  let geometry: Geometry | null = null;
  let seen = 0;
  let sent: string | null = null;
  let waitingFor: string | null = null;
  let startsAt: Hold | null = null;
  let isTouching = false;
  let bounceTo: number | null = null;
  let lastTouchScroll = -Infinity;
  let lastScroll = -Infinity;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let askedFor: string | null = null;
  let away: Away = { isAway: false, hasNew: false };
  let leftWith: Shown | null = null;

  const glide = makeGlide(() => place());
  const resized =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => update());

  const geometryOf = ({ parts, shown, scale }: Measured): Geometry => {
    const { scroller, column, list } = parts;
    const listTop = list.getBoundingClientRect().top;
    return {
      keys: shown.keys,
      tops,
      isMeasured: (key) => heights.has(key),
      start: (listTop - column.getBoundingClientRect().top) / scale + drift,
      most: scroller.scrollHeight - scroller.clientHeight,
      view: scroller.clientHeight,
    };
  };

  const rowsOf = ({ list }: Parts, { indexOf }: Shown) =>
    [...list.children].flatMap((child) => {
      const element = child as HTMLElement;
      const index = indexOf.get(element.dataset.key ?? '');
      return index === undefined ? [] : [{ element, index }];
    });

  const lay = (tall: ReadonlyMap<number, number>) => {
    if (parts === null || shown === null) return;
    let under = 0;
    let before = -1;
    for (const { element, index } of rowsOf(parts, shown)) {
      const bottom = drift + tops[index + 1]!;
      const isLead = index !== before + 1;
      const top =
        isLead && tall.has(index)
          ? bottom - tall.get(index)!
          : drift + tops[index]!;
      const margin = index === 0 || isLead ? top - under : 0;
      element.style.marginTop = `${margin}px`;
      under = bottom;
      before = index;
    }
    parts.list.style.minHeight = `${Math.max(0, drift + tops[tops.length - 1]!)}px`;
  };

  const keepSpace = (spot: Hold, key: string, space: number): Hold => {
    const before = spaces.get(key) ?? space;
    spaces.set(key, space);
    return spot.at === 'message' && spot.key === key && spot.offset !== 'middle'
      ? { ...spot, offset: spot.offset + before - space }
      : spot;
  };

  const measure = (
    { parts, shown, scale }: Measured,
    given: Hold,
  ): { readonly tall: ReadonlyMap<number, number>; readonly spot: Hold } => {
    const tall = new Map<number, number>();
    let spot = given;
    let before = -1;
    for (const { element, index } of rowsOf(parts, shown)) {
      const height = element.getBoundingClientRect().height / scale;
      const hasItsNeighbour = index === before + 1;
      if (hasItsNeighbour) {
        const key = shown.keys[index]!;
        heights.set(key, height);
        spot = keepSpace(spot, key, spaceIn(element) / scale);
      } else tall.set(index, height);
      before = index;
    }
    if (geometry === null) guess = guessOf(heights, guess);
    tops = topsOf(shown.keys, heights, guess);
    return { tall, spot };
  };

  const write = (top: number) => {
    if (parts === null) return;
    const { scroller } = parts;
    if (Math.abs(top - scroller.scrollTop) >= 0.1) scroller.scrollTop = top;
    seen = scroller.scrollTop;
  };

  const destination = () =>
    shown === null || geometry === null
      ? 0
      : scrollFor(held.hold, geometry, shown.indexOf);

  const place = () => {
    if (geometry === null) return;
    write(destination() + glide.left());
    draw();
    tellAway();
  };

  const draw = () => {
    if (parts === null || shown === null || geometry === null) return true;
    const { start } = geometry;
    const at = startsAt !== null ? destination() : parts.scroller.scrollTop;
    const band = { top: at - start, bottom: at - start + view };
    const near = nextSpan(tops, shown.near, band, view);
    const far = nextSpan(tops, shown.far, band, view * KEPT_SCREENS);
    if (near === null || far === null) return true;
    if (isSameSpan(near, shown.near) && isSameSpan(far, shown.far)) return true;
    shown = { ...shown, near, far };
    tell.draw(near, far);
    return false;
  };

  const tellAway = () => {
    if (parts === null || shown === null) return;
    const { scrollHeight, clientHeight, scrollTop } = parts.scroller;
    const isAway =
      held.hold.at === 'message' &&
      startsAt === null &&
      glide.left() === 0 &&
      scrollHeight - clientHeight - scrollTop > END_TOLERANCE_PX;
    if (!isAway) leftWith = null;
    else leftWith ??= shown;
    const hasNew = isAway && leftWith !== null && hasGrown(leftWith, shown);
    if (isAway === away.isAway && hasNew === away.hasNew) return;
    away = { isAway, hasNew };
    tell.away(away);
  };

  const askOlder = () => {
    if (parts === null || shown === null || geometry === null) return;
    const [first] = shown.keys;
    const { hasOlder, onOlder } = shown;
    if (!hasOlder || onOlder === undefined || first === undefined) return;
    const isNear = parts.scroller.scrollTop - drift < view;
    if (askedFor === first || !isNear) return;
    askedFor = first;
    tell.asking(true);
    Promise.resolve(onOlder()).then(
      () => tell.asking(false),
      () => {
        tell.asking(false);
        if (askedFor === first) askedFor = null;
      },
    );
  };

  const isMoving = () => isTouching || performance.now() - lastScroll < IDLE_MS;

  const isCut = ({ scrollTop, scrollHeight, clientHeight }: HTMLElement) => {
    const most = scrollHeight - clientHeight;
    return seen > most + 0.5 && Math.abs(scrollTop - most) < 1;
  };

  const heardScroll = (scroller: HTMLElement, at: Geometry) => {
    const { scrollTop } = scroller;
    if (Math.abs(scrollTop - seen) < 1 || isCut(scroller)) return null;
    const now = performance.now();
    if (scrollTop > at.most + 1) bounceTo = at.most;
    else if (bounceTo !== null && scrollTop < bounceTo - 1) bounceTo = null;
    const isUp = bounceTo === null && scrollTop < seen;
    const here =
      held.hold.at === 'end' && !isUp ? END : holdAt(at, scrollTop, isUp);
    const next = scrolled(held, here, now, glide.left() !== 0);
    held = next.held;
    if (next.isPutBack) return next;
    seen = scrollTop;
    lastScroll = now;
    if (isTouching || now - lastTouchScroll < IDLE_MS) lastTouchScroll = now;
    clearTimeout(idle);
    idle = setTimeout(onIdle, IDLE_MS);
    return next;
  };

  const makeRoom = (
    { parts: { column, room }, shown, scale }: Measured,
    flat: Geometry,
  ) => {
    if (sent === null) return;
    const sentAt = shown.indexOf.get(sent);
    const foot =
      (column.getBoundingClientRect().bottom -
        room.getBoundingClientRect().bottom) /
      scale;
    const wanted = sentAt === undefined ? 0 : roomUnder(flat, foot, sentAt);
    room.style.height = `${wanted}px`;
    if (wanted > 0) return;
    sent = null;
    if (held.hold.at === 'message' && held.hold.offset === 'middle')
      held = { ...held, hold: END };
  };

  const glideFrom = (top: number) => {
    const far = top - destination();
    glide.start(Math.min(Math.max(far, -view), view));
  };

  const update = () => {
    if (parts === null || shown === null) return;
    const { scroller } = parts;
    if (scroller.clientHeight === 0) {
      glide.stop();
      isTouching = false;
      lastScroll = -Infinity;
      view = 0;
      return;
    }
    const before = geometry;
    tops = topsOf(shown.keys, heights, guess);
    lay(new Map());
    const wasHidden = view === 0;
    const isResized = scroller.clientHeight !== view;
    view = scroller.clientHeight;
    if (before !== null && !isResized) heardScroll(scroller, before);

    const isReading =
      held.hold.at === 'message' && held.hold.offset !== 'middle';
    const onScreen =
      startsAt ??
      (isReading || before === null ? held.hold : messageAt(before, seen));
    const measured = { parts, shown, scale: scaleOf(scroller) };
    const { tall, spot } = measure(measured, onScreen);
    if (isReading) held = { ...held, hold: spot };
    if (held.hold.at === 'message' && !shown.indexOf.has(held.hold.key))
      held = { ...held, hold: END };

    drift = 0;
    geometry = geometryOf(measured);
    makeRoom(measured, geometry);
    const spotTop = topFor(spot, geometry, shown.indexOf);
    const isStill =
      spotTop !== null && startsAt === null && !wasHidden && isMoving();
    if (isStill) drift = scroller.scrollTop - spotTop;
    lay(tall);
    geometry = geometryOf(measured);

    if (startsAt !== null) {
      startsAt = spot;
      if (!draw()) return;
      startsAt = null;
      glideFrom(spotTop ?? scroller.scrollTop);
      held = intend(held.hold, performance.now());
    } else if (
      isResized &&
      !wasHidden &&
      spotTop !== null &&
      held.hold.at === 'message' &&
      held.hold.offset === 'middle'
    )
      glideFrom(spotTop);
    if (isStill) seen = scroller.scrollTop;
    else write(destination() + glide.left());
    draw();
    askOlder();
    tellAway();
  };

  const go = (hold: Hold) => {
    if (parts === null || geometry === null) return;
    const now = performance.now();
    if (now - lastTouchScroll < IDLE_MS) stopMomentum(parts.scroller);
    held = intend(hold, now);
    lastScroll = -Infinity;
    startsAt = messageAt(geometry, parts.scroller.scrollTop);
    update();
  };

  const onIdle = () => {
    clearTimeout(idle);
    if (parts === null) return;
    const isBehind =
      held.hold.at === 'end' && destination() - parts.scroller.scrollTop >= 1;
    if (isMoving()) idle = setTimeout(onIdle, IDLE_MS);
    else if (isBehind) go(END);
    else if (drift !== 0) update();
  };

  const onScroll = () => {
    if (parts === null || geometry === null || view === 0) return;
    const { scroller } = parts;
    if (scroller.clientHeight !== view) return;
    const most = scroller.scrollHeight - scroller.clientHeight;
    const heard = heardScroll(scroller, { ...geometry, most });
    if (heard === null) return;
    if (heard.isPutBack) return place();
    draw();
    askOlder();
    tellAway();
  };

  const onHand = () => {
    if (parts === null || geometry === null) return;
    held = { ...held, guardedUntil: 0 };
    bounceTo = null;
    if (glide.left() === 0) return;
    glide.stop();
    const here = holdAt(geometry, parts.scroller.scrollTop, false);
    held = { ...held, hold: here };
    tellAway();
  };

  const attach = (given: Parts) => {
    parts = given;
    const { scroller } = given;
    const touchstart = () => {
      isTouching = true;
      onHand();
    };
    const touchend = (event: TouchEvent) => {
      if (event.touches.length > 0) return;
      isTouching = false;
      lastTouchScroll = lastScroll;
      onIdle();
    };
    const pointerdown = (event: PointerEvent) => {
      const isOnScrollbar = event.target === scroller;
      if (isOnScrollbar && event.pointerType === 'mouse') onHand();
    };
    const keydown = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key) && !isTyping(event.target)) onHand();
    };
    const passive = { passive: true } as const;
    scroller.addEventListener('scroll', onScroll, passive);
    scroller.addEventListener('wheel', onHand, passive);
    scroller.addEventListener('touchstart', touchstart, passive);
    scroller.addEventListener('touchend', touchend, passive);
    scroller.addEventListener('touchcancel', touchend, passive);
    scroller.addEventListener('pointerdown', pointerdown, passive);
    document.addEventListener('keydown', keydown, passive);
    resized?.observe(scroller);
    return () => {
      glide.stop();
      clearTimeout(idle);
      resized?.disconnect();
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('wheel', onHand);
      scroller.removeEventListener('touchstart', touchstart);
      scroller.removeEventListener('touchend', touchend);
      scroller.removeEventListener('touchcancel', touchend);
      scroller.removeEventListener('pointerdown', pointerdown);
      document.removeEventListener('keydown', keydown);
    };
  };

  return {
    attach,
    watch: (row: HTMLElement) => {
      resized?.observe(row, { box: 'border-box' });
      return () => resized?.unobserve(row);
    },
    toEnd: () => go(END),
    drawn: (now: Shown) => {
      const before = shown;
      shown = now;
      const isSent =
        before !== null &&
        now.pinned !== before.pinned &&
        typeof now.pinned === 'string';
      if (isSent) waitingFor = now.pinned;
      if (
        waitingFor !== null &&
        before !== null &&
        now.indexOf.has(waitingFor)
      ) {
        sent = waitingFor;
        waitingFor = null;
        return go({ at: 'message', key: sent, offset: 'middle' });
      }
      update();
    },
  };
};

const hasGrown = (before: Shown, now: Shown) => {
  const last = now.keys.at(-1);
  const first = before.keys[0];
  const from = first === undefined ? 0 : (now.indexOf.get(first) ?? 0);
  return (
    (last !== undefined && !before.indexOf.has(last)) ||
    now.keys.length - from > before.keys.length
  );
};
