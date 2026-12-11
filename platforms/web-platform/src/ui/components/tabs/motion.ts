/*
 * How a Tabs' mark, tabs and panels move together. With panels to swipe,
 * the panels' scroll is the one source: wherever they are, even halfway
 * between two, the mark is there too, between the two tabs, and each
 * tab's text is lit by how much of its panel is in view. When a swipe
 * comes to rest on another panel, its tab is selected.
 *
 * A finger's swipe is ours: the panels follow it sideways, and when it
 * lets go they slide on to the nearest panel, or the next one on a
 * flick, as fast as a press takes them there, on the same curve, easing
 * out, with no bounce. The browser's own snap is slow to land and holds
 * on to the next touch. Up and down is the browser's, even while they
 * slide. A trackpad or a wheel scrolls them as the browser does, and its
 * snap brings them to a panel.
 *
 * When the tabs don't fit their row, the row moves with the panels too,
 * so the tab coming in is always in view. It starts from wherever the row
 * is, even scrolled by hand away from the selected tab, and goes straight
 * from there to the new tab in its middle, arriving as the panels do: it
 * never first slides back to the tab it is leaving. A swipe let go of
 * that springs back takes the row back to where it was.
 *
 * With no panels, the mark goes to the selected tab, and CSS moves it;
 * the row scrolls it to the middle smoothly.
 *
 * Each tab's label in the selected color is clipped to wherever the mark
 * is over it, and the row fades out at an end with more tabs past it.
 *
 * A row that fits, with nothing to scroll, is scrubbed: press anywhere on
 * it, and the mark comes to the finger or the mouse. Slide sideways, and
 * it follows the whole way, between two tabs as much as on one, and the
 * page never scrolls under it. The panels don't follow it: they show the
 * tab the mark is nearest, and slide over to the next once the mark is
 * past halfway to it. Let go, and the mark settles on the nearest tab,
 * or the next one on a flick, and it is selected. A row too long to fit
 * scrolls under the finger instead.
 *
 * It writes styles straight onto the elements, so following a finger
 * never renders React.
 */

import { DURATIONS } from '../../foundations/index.ts';
import { createKeep } from './keep.ts';

/** Asks the tabs to select a value, as a swipe that came to rest on its panel. */
export type Select = (value: string, event: Event) => void;

export type TabsMotion = {
  /** The tab list and its mark. Returns the cleanup. */
  readonly bindList: (list: HTMLElement, indicator: HTMLElement) => () => void;
  /** The viewport the panels swipe in. Returns the cleanup. */
  readonly bindPanels: (panels: HTMLElement) => () => void;
  /** The selected value changed: scroll its panel into view, or move the mark. */
  readonly show: (value: string | null) => void;
  /** What a swipe that comes to rest calls. */
  select: Select;
};

type Box = { readonly left: number; readonly width: number };

/**
 * One movement of the panels: where they rested as it began, where the
 * row was then, and, for a press, the panel it goes to. A swipe goes to
 * the panel next to `from` on the side the finger takes it.
 */
type Move = {
  readonly from: number;
  readonly start: number;
  readonly to?: number;
};

// How far, in px, the row fades out at an end with tabs past it.
const FADE = 24;

// How long the panels rest before a swipe counts as over, where the
// browser misses `scrollend`.
const REST = 150;

// How far, in px, a press on a row that fits moves sideways before it
// is a drag: less is a tap.
const DRAG_START = 8;

// How far ahead, in ms, a drag let go is carried by its speed when the
// tab it settles on is picked, so a flick goes on to the next tab.
const FLICK_MS = 120;

// A pointer that has held still this long, in ms, before it lifts has
// stopped: its last speed is no flick.
const STILL_MS = 60;

// How fast, in px per ms, a finger lets go of the panels for it to be a
// flick, on to the next panel however little of it is in view.
const FLICK_SPEED = 0.3;

// What a Gesture Zone around the tabs, such as a sidebar's, reads to keep
// its hands off a touch.
const ZONE = 'data-zone-gesture';

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

const valueOf = (element: HTMLElement) => element.dataset['value'];

// How long the panels slide to a pressed tab: the float duration, 200ms,
// quick enough that a press feels answered at once.
const SETTLE_MS = DURATIONS.find((duration) => duration.title === 'Float')!.ms;

// The curve they slide on: out, fast at first and slowing to a stop on
// the panel, never past it, so nothing bounces. `t` and what it returns
// run from 0 to 1.
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function createTabsMotion(): TabsMotion {
  let list: HTMLElement | null = null;
  let indicator: HTMLElement | null = null;
  let viewport: HTMLElement | null = null;
  let value: string | null = null;
  let shown = false;
  // The first time the mark is placed with no panels, it appears where it
  // belongs instead of sliding in from the start.
  let settling = true;
  // Where the panels last rested, and the movement under way since.
  let rest: number | undefined;
  let move: Move | null = null;
  // Stops the slide under way, if one is.
  let gliding: (() => void) | undefined;
  // Whether a finger is on the panels: until it lifts, they haven't come
  // to rest, however still they hold.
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

  // The panel they last came to rest on, and each one's place up and down.
  let landed: number | undefined;
  const keep = createKeep({
    row: () => list?.closest<HTMLElement>('[data-slot="tabs-top"]') ?? null,
    viewport: () => viewport,
    panels,
  });

  const rtl = () =>
    viewport !== null && getComputedStyle(viewport).direction === 'rtl';

  // Where the panels are, in panels: 1.5 is halfway from the second to
  // the third. Undefined while the viewport has no width.
  const position = (): number | undefined => {
    if (viewport === null || viewport.clientWidth === 0) return undefined;
    // A right-to-left page scrolls to negative lefts.
    const left = viewport.scrollLeft * (rtl() ? -1 : 1);
    return left / viewport.clientWidth;
  };

  // Where a finger scrubbing the row has the mark, in tabs: 1.5 is
  // halfway from the second to the third. It leads the panels while set.
  let dragAt: number | undefined;
  // Whether the scrub has been let go, the mark going on to its tab, and
  // what ends that once it is there.
  let releasing = false;
  let released: ReturnType<typeof setTimeout> | undefined;

  // How much each tab is lit, 0 to 1: by its own distance from `at` while
  // the row is scrubbed, by its panel's when the panels swipe, or 1 for
  // the selected tab alone.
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

  // Where the mark is with the panels at `at`: between two tabs when two
  // are lit. Undefined when no tab is.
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

  // How far the row scrolls to put a box in its middle, as far as it can.
  const middle = (box: Box) => {
    if (list === null) return 0;
    const to = box.left + box.width / 2 - list.clientWidth / 2;
    return Math.min(Math.max(to, 0), list.scrollWidth - list.clientWidth);
  };

  // Where the row ends with the panels at panel `index`.
  const endFor = (index: number): number | undefined => {
    const panel = panels()[index];
    if (panel === undefined) return undefined;
    const tab = tabs().find((each) => valueOf(each) === valueOf(panel));
    return tab === undefined
      ? undefined
      : middle({ left: tab.offsetLeft, width: tab.offsetWidth });
  };

  // Whether the row is too long to fit: its tabs, side by side, are wider
  // than it. Measured from the tabs, not the row's own scroll, which the
  // mark under the last tab can reach a fraction past. A pixel over is
  // rounding: it fits.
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

  // The panel a movement goes to: a press's, or for a swipe the one next
  // to where it began, on the side the panels have gone.
  const targetOf = ({ from, to }: Move, at: number) =>
    to ?? Math.round(from) + Math.sign(at - from);

  // Moves the row with the panels, in a straight line from where it was
  // as they began to the tab they go to in its middle, as far along as
  // the panels are. Never through the tabs between, so never backwards.
  // It reads only where the panels are, never waits to hear they stopped:
  // a swipe that reaches the next panel carries on from there as a new
  // one, and a press is over once its panel is in view.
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

  // Scrolls the row, if it must, so the tab of panel `index` is wholly in
  // view: what is sure to happen whenever the panels stop.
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

  // Fades the row out at an end with tabs past it, by as much as is left
  // to scroll that way, up to `FADE`: at the end itself, not at all.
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
    const clamp = (px: number) => `${Math.min(FADE, Math.max(0, px))}px`;
    list.style.setProperty('--tabs-fade-left', clamp(left));
    list.style.setProperty('--tabs-fade-right', clamp(right));
  };

  // Clips each tab's selected copy to where the mark is over it, in the
  // tab's own terms: insets from its left and right edges. They run past
  // the tab, negative or wider than it, rather than stop at its edges, so
  // they change in step with the mark as CSS moves both.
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

  // Puts the mark where the lit tabs are and clips each tab's selected
  // label to it. While the panels move, the row moves with them.
  const place = () => {
    if (list === null || indicator === null) return;
    const all = tabs();
    const swiping = panels().length > 0;
    const scrubbing = dragAt !== undefined;
    const at = scrubbing ? dragAt : swiping ? position() : undefined;
    // Frame by frame while a swipe or a moving finger has the mark; on a
    // transition as a press brings it to the finger and as it is let go.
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

  // Every panel on screen takes a touch, even while it slides in, so a
  // touch on the panel coming in is that panel's, not passed through to
  // the row of panels. Only a panel wholly out of view is inert. React's
  // `inert` agrees once they rest, on the selected panel alone.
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

  // Slides the panels to panel `index`. The browser's snap is off until
  // they land, or it would pull each frame back to a panel. A wheel, a
  // mouse pressed on them or another press stops it where it is and
  // hands the panels back, and so does a finger, once it moves them
  // sideways: one scrolling up and down leaves it be. As it lands, the
  // tab is selected.
  const slideTo = (index: number) => {
    if (viewport === null) return;
    gliding?.();
    const element = viewport;
    const to = index * element.clientWidth * (rtl() ? -1 : 1);
    // The slide starts from wherever the panels are on its first frame,
    // after any scroll of the browser's own has been stopped below.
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
    // Scrolling the panels to where they are stops any scroll of the
    // browser's own still under way, such as a snap from the last move.
    element.scrollTo?.({ left: element.scrollLeft, behavior: 'instant' });
    element.addEventListener('pointerdown', byMouse, { passive: true });
    element.addEventListener('wheel', stop, { passive: true });
    gliding = stop;
    frame = requestAnimationFrame(step);
  };

  // Takes the panels from wherever they are, even mid-swipe with the
  // browser's snap still carrying them, to panel `index`, the row going
  // with them over the whole way.
  const glide = (index: number, at: number) => {
    rest = at;
    if (list !== null) {
      move = { from: at, start: list.scrollLeft, to: index };
    }
    if (reducedMotion()) scrollTo(index, 'instant');
    else slideTo(index);
  };

  // A press on the tab already selected, while the panels are away from
  // its panel, as when a swipe is let go and the tab it started from is
  // pressed to go back: its value doesn't change, so `show` never hears
  // of it, and the swipe would carry on and select the next tab. The
  // panels go back to its panel instead. A press on another tab is
  // `show`'s, as its value changes; so is one already gliding there.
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

  // Whether a sideways drag along the row moves the selection: when the
  // row fits, with nothing of its own to scroll, and has a tab to go to.
  const draggable = () => !overflows() && enabled().length > 1;

  // A row that can be scrubbed is the tabs' alone: a Gesture Zone around
  // them, such as a sidebar's, keeps off it, and a finger on it moves the
  // mark and nothing else, the page neither way. Written only when it
  // changes, as it is checked every frame.
  let claimed: boolean | undefined;
  const claim = () => {
    if (list === null) return;
    const can = draggable();
    if (can === claimed) return;
    claimed = can;
    list.toggleAttribute('data-draggable', can);
    if (can) {
      list.setAttribute(ZONE, 'disabled');
      list.style.touchAction = 'none';
    } else {
      list.removeAttribute(ZONE);
      list.style.removeProperty('touch-action');
    }
  };

  // Lets go of the pointer the scrub held.
  const release = (pointerId?: number) => {
    if (
      pointerId !== undefined &&
      list?.hasPointerCapture?.(pointerId) === true
    )
      list.releasePointerCapture(pointerId);
  };

  // Where `x`, a pointer's place on the screen, is along the row, in
  // tabs: 0 on the first tab's middle, 1.5 halfway from the second's to
  // the third's. Past either end it carries on at the last step's rate.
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

  // How far a scrub may take the mark: from the first tab it can select
  // to the last.
  const clampAt = (at: number): number => {
    const all = tabs();
    const open = enabled();
    const first = all.indexOf(open[0]!);
    const last = all.indexOf(open.at(-1)!);
    return Math.min(last, Math.max(first, at));
  };

  // The tab that can be selected nearest `at`, as an index.
  const nearest = (at: number): number => {
    const all = tabs();
    const open = enabled().map((tab) => all.indexOf(tab));
    return open.reduce((best, each) =>
      Math.abs(each - at) < Math.abs(best - at) ? each : best,
    );
  };

  // The panel the panels are on their way to under a scrub.
  let heading: number | undefined;

  // Slides the panels to the panel of tab `index`, as a press does: under
  // a scrub they follow the tab the mark is nearest, never the mark
  // itself, so they are never left between two. A slide already going
  // there carries on.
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

  // Puts the mark at `at` tabs, and the panels on the tab nearest it.
  const drive = (at: number) => {
    dragAt = at;
    cut(nearest(at));
    place();
  };

  // The scrub is over: the mark goes on to tab `index` on its transition,
  // and the panels show its panel. It hands the mark back to the panels
  // once it is there, so the transition plays out whole.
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

  // A press on a row that can be scrubbed: where it landed, whether it
  // has become a drag, and the last place the mark was taken to and
  // when, with how fast it went, for a flick as it is let go.
  let drag: {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    dragging: boolean;
    at: number;
    time: number;
    speed: number;
  } | null = null;

  // Pressed anywhere on the row, the mark comes to the pointer, and the
  // panels to the tab it is nearest. The pointer is held from the start,
  // so a finger that wanders off the row is still the scrub's until it
  // lifts.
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

  // A press the browser cancelled is nothing: the mark and the panels go
  // back to the selected tab.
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
      // Up or down moves nothing: only sideways is a drag.
      if (Math.abs(event.clientX - drag.x) < DRAG_START) return;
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
      // Where it was going as it was let go: of the two tabs the mark is
      // between, a flick picks the one it was heading for, and a let-go
      // that had come to a stop the nearer one.
      const moving = event.timeStamp - ended.time < STILL_MS;
      const ahead = ended.at + (moving ? ended.speed * FLICK_MS : 0);
      index = nearest(
        clampAt(
          Math.max(
            Math.floor(ended.at),
            Math.min(Math.ceil(ended.at), Math.round(ahead)),
          ),
        ),
      );
    } else {
      // A tap: the tab under it, unless that one can't be selected.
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

  // The panels came to rest: the movement is over, and the tab of the
  // panel they rest on is selected. Not while they slide, as the browser
  // may say they stopped after every frame, nor while a finger holds them.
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
      // `touch-action` already keeps the page still under the row; this
      // keeps it still in a browser that decides before it reads that.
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
        element.removeAttribute(ZONE);
        element.style.removeProperty('touch-action');
        claimed = undefined;
        if (list === element) list = indicator = null;
      };
    },

    bindPanels(element) {
      viewport = element;
      let timer: ReturnType<typeof setTimeout> | undefined;
      // `scrollend` where the browser has it, and a rest in the scroll
      // events everywhere, for the browsers that miss it after a swipe.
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
        timer = setTimeout(() => settle(event), REST);
      };
      // The finger swiping the panels: where it landed, whether it has
      // moved them yet, where they were then, and its last place, when,
      // and how fast it went, for a flick.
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
        // Two fingers are a pinch, not a swipe.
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
      // Up or down is the browser's: only a finger moving sideways first,
      // the way the panels can go, takes them, stopping any slide where
      // it is, and from there they follow it, never past the first or the
      // last. The browser doesn't scroll them too: `touch-action` keeps it
      // off where it can, and the move is cancelled where it can't, as in
      // something that scrolls of its own inside a panel. A finger moving
      // past the first or the last, as a Gesture Zone's swipe that pulls
      // out a sidebar, is not theirs.
      const onMove = (event: TouchEvent) => {
        const id = swipe?.id;
        const finger = [...event.changedTouches].find(
          (each) => each.identifier === id,
        );
        if (swipe === null || finger === undefined) return;
        if (!swipe.dragging) {
          const across = Math.abs(finger.clientX - swipe.x);
          const down = Math.abs(finger.clientY - swipe.y);
          if (Math.max(across, down) < DRAG_START) return;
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
      // The finger let go: the panels slide on to the panel they are
      // nearest, or on a flick the next one the way it went.
      const letGoOf = (event: TouchEvent) => {
        const ended = swipe;
        swipe = null;
        const at = position();
        if (ended === null || !ended.dragging || at === undefined) return false;
        const moving = event.timeStamp - ended.time < STILL_MS;
        const flick = moving && Math.abs(ended.speed) > FLICK_SPEED;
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
      // A finger lifting may leave the panels still, with no scroll after
      // it to say so: look again once they have had time to rest.
      const onUp = (event: TouchEvent) => {
        if (event.touches.length > 0) return;
        holding = false;
        clearTimeout(timer);
        if (!letGoOf(event)) timer = setTimeout(() => settle(event), REST);
      };
      element.addEventListener('scroll', onScroll, { passive: true });
      element.addEventListener('touchstart', onDown, { passive: true });
      element.addEventListener('touchmove', onMove, { passive: false });
      element.addEventListener('touchend', onUp, { passive: true });
      element.addEventListener('touchcancel', onUp, { passive: true });
      if (native) element.addEventListener('scrollend', settle);
      // A new width moves every panel: keep the selected one in view.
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
      // UI SDK, as it shows a panel again, undoes what it did as it last
      // hid it, and leaves it inert: a panel in view that takes no touch.
      // Whatever writes `inert`, where the panels are has the last word.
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
      // A scrub let go of on this tab: the mark is already on its way
      // there, and is left to arrive. Any other change ends the scrub.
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
          // A press, even mid-swipe and past halfway to its panel: the
          // panels slide there, rather than being left to a
          // snap that may still carry them the other way.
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
