import type { KnownHeights } from './heights.ts';
import {
  END,
  END_TOLERANCE_PX,
  holdAt,
  intend,
  roomUnder,
  scrolled,
  scrollFor,
  touched,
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

export const makeKeeper = (known: KnownHeights, tell: Tell) => {
  let parts: Parts | null = null;
  let shown: Shown | null = null;
  let held: Held = { hold: END, mover: 'us', guardedUntil: 0 };
  let heights = new Map<string, number>();
  const spaces = new Map<string, number>();
  let width = -1;
  let view = 0;
  let guess = GUESSED_HEIGHT_PX;
  let drift = 0;
  let tops = topsOf([], heights, guess);
  let geometry: Geometry | null = null;
  let seen = 0;
  let sent: string | null = null;
  let waitingFor: string | null = null;
  let isStarting = false;
  let isTouching = false;
  let lastTouchScroll = -Infinity;
  let lastScroll = -Infinity;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let askedFor: string | null = null;
  let away: Away = { isAway: false, hasNew: false };
  let leftWith: Shown | null = null;

  const glide = makeGlide(() => place());

  const geometryOf = (
    { scroller, column, list }: Parts,
    { keys }: Shown,
    scale: number,
  ): Geometry => ({
    keys,
    tops,
    isMeasured: (key) => heights.has(key),
    start:
      (list.getBoundingClientRect().top - column.getBoundingClientRect().top) /
        scale +
      drift,
    most: scroller.scrollHeight - scroller.clientHeight,
    view: scroller.clientHeight,
  });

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
    parts.list.style.paddingBottom = `${Math.max(0, drift + tops[tops.length - 1]! - under)}px`;
  };

  const keepSpace = (key: string, space: number) => {
    const before = spaces.get(key) ?? space;
    spaces.set(key, space);
    const { hold } = held;
    if (hold.at !== 'message' || hold.key !== key || before === space) return;
    if (hold.offset === 'middle') return;
    const offset = hold.offset + before - space;
    held = { ...held, hold: { ...hold, offset } };
  };

  const measure = (scale: number) => {
    const tall = new Map<number, number>();
    if (parts === null || shown === null) return tall;
    let before = -1;
    for (const { element, index } of rowsOf(parts, shown)) {
      const height = element.getBoundingClientRect().height / scale;
      const hasItsNeighbour = index === before + 1;
      if (hasItsNeighbour) {
        const key = shown.keys[index]!;
        heights.set(key, height);
        keepSpace(key, spaceIn(element) / scale);
      } else tall.set(index, height);
      before = index;
    }
    if (geometry === null) guess = guessOf(heights, guess);
    tops = topsOf(shown.keys, heights, guess);
    return tall;
  };

  const write = (top: number) => {
    if (parts === null) return;
    const { scroller } = parts;
    if (Math.abs(top - scroller.scrollTop) >= 0.1) scroller.scrollTop = top;
    seen = scroller.scrollTop;
  };

  const place = () => {
    if (parts === null || shown === null || geometry === null) return;
    if (held.mover === 'us' || held.hold.at === 'end')
      write(scrollFor(held.hold, geometry, shown.indexOf) + glide.left());
    draw();
    tellAway();
  };

  const destination = () => {
    if (shown === null || geometry === null) return 0;
    return scrollFor(held.hold, geometry, shown.indexOf);
  };

  const draw = () => {
    if (parts === null || shown === null || geometry === null) return true;
    const { start } = geometry;
    const at = isStarting ? destination() : parts.scroller.scrollTop;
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
      !isStarting &&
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

  const update = () => {
    if (parts === null || shown === null) return;
    const { scroller, column, room } = parts;
    const before = geometry;
    if (scroller.clientHeight === 0) {
      glide.stop();
      isTouching = false;
      held = { ...held, mover: 'us' };
      view = 0;
      return;
    }
    if (scroller.clientWidth !== width) {
      width = scroller.clientWidth;
      heights = known.at(width);
      if (heights.size > 0) guess = guessOf(heights, guess);
    }
    tops = topsOf(shown.keys, heights, guess);
    lay(new Map());
    const { scrollTop } = scroller;
    const scale = scaleOf(scroller);
    const most = scroller.scrollHeight - scroller.clientHeight;
    const isCut = seen > most + 0.5 && Math.abs(scrollTop - most) < 1;
    const isResized = scroller.clientHeight !== view;
    const wasHidden = view === 0;
    view = scroller.clientHeight;
    if (
      before !== null &&
      held.mover === 'person' &&
      !isCut &&
      !isResized &&
      Math.abs(scrollTop - seen) >= 1
    )
      held = { ...held, hold: holdAt(before, scrollTop) };

    const tall = measure(scale);

    const isHeldByMessage =
      held.hold.at === 'message' && shown.indexOf.has(held.hold.key);
    if (held.hold.at === 'message' && !isHeldByMessage)
      held = { ...held, hold: END };
    const isAbsorbed = held.mover === 'person' && isHeldByMessage && isMoving();
    const driftBefore = drift;
    drift = 0;
    const flat = geometryOf(parts, shown, scale);
    const sentAt = sent === null ? undefined : shown.indexOf.get(sent);
    if (sentAt !== undefined) {
      const foot =
        (column.getBoundingClientRect().bottom -
          room.getBoundingClientRect().bottom) /
        scale;
      const wanted = roomUnder(flat, foot, sentAt);
      room.style.height = `${wanted}px`;
      if (wanted === 0) {
        sent = null;
        if (held.hold.at === 'message' && held.hold.offset === 'middle')
          held = { ...held, hold: END };
      }
    }
    if (isAbsorbed && held.hold.at === 'message') {
      const index = shown.indexOf.get(held.hold.key)!;
      const offset = held.hold.offset === 'middle' ? 0 : held.hold.offset;
      drift = scrollTop + offset - flat.start - flat.tops[index]!;
    }
    lay(tall);
    geometry = geometryOf(parts, shown, scale);

    if (isStarting) {
      if (driftBefore !== 0) write(scrollTop - driftBefore);
      if (!draw()) return;
      isStarting = false;
      const far = scroller.scrollTop - destination();
      glide.start(Math.min(Math.max(far, -view), view));
      held = intend(held.hold, performance.now());
    } else if (
      isResized &&
      !wasHidden &&
      held.hold.at === 'message' &&
      held.hold.offset === 'middle'
    )
      glide.start(seen - destination());
    if (!isAbsorbed)
      write(scrollFor(held.hold, geometry, shown.indexOf) + glide.left());
    else seen = scroller.scrollTop;
    draw();
    askOlder();
    tellAway();
  };

  const go = (hold: Hold) => {
    if (parts === null) return;
    const now = performance.now();
    if (now - lastTouchScroll < IDLE_MS) stopMomentum(parts.scroller);
    held = intend(hold, now);
    isStarting = true;
    update();
  };

  const onIdle = () => {
    clearTimeout(idle);
    if (isMoving()) idle = setTimeout(onIdle, IDLE_MS);
    else if (drift !== 0) update();
  };

  const onScroll = () => {
    if (parts === null || geometry === null || view === 0) return;
    const { scroller } = parts;
    const { scrollTop } = scroller;
    if (scroller.clientHeight !== view) return;
    if (Math.abs(scrollTop - seen) < 1) return;
    const now = performance.now();
    if (held.mover === 'person') {
      lastScroll = now;
      if (isTouching || now - lastTouchScroll < IDLE_MS) lastTouchScroll = now;
    }
    const most = scroller.scrollHeight - scroller.clientHeight;
    const isCut = seen > most + 0.5 && Math.abs(scrollTop - most) < 1;
    if (isCut) {
      seen = scrollTop;
      return;
    }
    geometry = { ...geometry, most };
    const next = scrolled(
      held,
      holdAt(geometry, scrollTop),
      now,
      glide.left() !== 0,
    );
    held = next.held;
    if (next.isPutBack) return place();
    seen = scrollTop;
    draw();
    askOlder();
    tellAway();
    clearTimeout(idle);
    idle = setTimeout(onIdle, IDLE_MS);
  };

  const onHand = () => {
    if (parts === null || geometry === null) return;
    const isGliding = glide.left() !== 0;
    glide.stop();
    held = touched(held, holdAt(geometry, parts.scroller.scrollTop), isGliding);
    if (isGliding) tellAway();
  };

  const attach = (given: Parts) => {
    parts = given;
    const { scroller, list } = given;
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
    const resized =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    resized?.observe(scroller);
    resized?.observe(list);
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
    toEnd: () => go(END),
    drawn: (now: Shown) => {
      const before = shown;
      shown = now;
      const isOtherList =
        before !== null &&
        (before.keys.length !== now.keys.length ||
          before.keys[0] !== now.keys[0]);
      if (isOtherList) guess = guessOf(heights, guess);
      const isSent =
        before !== null &&
        now.pinned !== before.pinned &&
        typeof now.pinned === 'string';
      if (isSent) waitingFor = now.pinned;
      if (waitingFor !== null && now.indexOf.has(waitingFor)) {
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
