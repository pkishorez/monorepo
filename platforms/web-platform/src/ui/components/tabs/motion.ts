/*
 * How a Tabs' mark, tabs and panels move together. With panels to swipe,
 * the panels' scroll is the one source: wherever they are, even halfway
 * between two, the mark is there too, between the two tabs, and each
 * tab's text is lit by how much of its panel is in view. When a swipe
 * comes to rest on another panel, its tab is selected.
 *
 * A swipe is the browser's own: it scrolls the panels under the finger
 * and snaps them to a panel when it lets go. A press moves them on a
 * spring of ours, from still.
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
 * It writes styles straight onto the elements, so following a finger
 * never renders React.
 */

import { DURATIONS } from '../../foundations/index.ts';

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

// What stops the spring: the person taking the panels.
const HAND_BACK = ['pointerdown', 'touchstart', 'wheel'] as const;

// How far, in px, the row fades out at an end with tabs past it.
const FADE = 24;

// How long the panels rest before a swipe counts as over, where the
// browser misses `scrollend`.
const REST = 150;

const reducedMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

const valueOf = (element: HTMLElement) => element.dataset['value'];

// The spring the panels move on after a press: critically damped, so it
// never bounces, and within 5% of where it goes in the panel duration,
// 250ms.
const SETTLE_MS = DURATIONS.find((duration) => duration.title === 'Panel')!.ms;
// (1 + ωt)e^-ωt, what is left of a spring started still, is 5% at ωt ≈ 4.744.
const OMEGA = 4.744 / SETTLE_MS;

// A spring `x0` px from where it goes, moving at `v0` px/ms: how far from
// there it is, and how fast it moves, `t` ms later.
const spring = (x0: number, v0: number) => {
  const b = v0 + OMEGA * x0;
  return {
    offset: (t: number) => Math.exp(-OMEGA * t) * (x0 + b * t),
    speed: (t: number) => Math.exp(-OMEGA * t) * (b - OMEGA * (x0 + b * t)),
  };
};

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
  // Stops the spring under way, if one is.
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

  // How much each tab is lit, 0 to 1: by its panel's distance from `at`
  // when the panels swipe, or 1 for the selected tab alone.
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
    panels().forEach((panel, index) => {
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

  const overflows = () => list !== null && list.scrollWidth > list.clientWidth;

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
    const at = swiping ? position() : undefined;
    list.toggleAttribute('data-tracking', swiping || settling);
    const box = boxOf(weights(all, at));
    clip(all, box);
    if (box === undefined) {
      indicator.removeAttribute('data-visible');
    } else {
      indicator.style.translate = `${box.left}px 0`;
      indicator.style.width = `${box.width}px`;
      indicator.setAttribute('data-visible', '');
      if (at !== undefined) follow(at);
    }
    fade();
  };

  const scrollTo = (index: number, behavior: ScrollBehavior) => {
    if (viewport === null) return;
    const left = index * viewport.clientWidth * (rtl() ? -1 : 1);
    viewport.scrollTo({ left, behavior });
  };

  // Springs the panels to panel `index` from still. The browser's snap is
  // off until it lands, or it would pull each frame back to a panel; a
  // touch, a wheel or another press stops it where it is and hands the
  // panels back. As it lands, the tab is selected.
  const springTo = (index: number) => {
    if (viewport === null) return;
    gliding?.();
    const element = viewport;
    const to = index * element.clientWidth * (rtl() ? -1 : 1);
    // The spring starts from wherever the panels are on its first frame,
    // after any scroll of the browser's own has been stopped below.
    let path: ReturnType<typeof spring> | undefined;
    let start = 0;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      element.style.removeProperty('scroll-snap-type');
      for (const type of HAND_BACK) element.removeEventListener(type, stop);
      if (gliding === stop) gliding = undefined;
    };
    const step = (now: number) => {
      if (path === undefined) {
        path = spring(element.scrollLeft - to, 0);
        start = now;
      }
      const t = now - start;
      const offset = path.offset(t);
      const landed =
        (Math.abs(offset) < 0.5 && Math.abs(path.speed(t)) < 0.05) ||
        t > SETTLE_MS * 4;
      element.scrollLeft = landed ? to : to + offset;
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
    element.scrollTo({ left: element.scrollLeft, behavior: 'instant' });
    for (const type of HAND_BACK)
      element.addEventListener(type, stop, { passive: true });
    gliding = stop;
    frame = requestAnimationFrame(step);
  };

  // The panels came to rest: the movement is over, and the tab of the
  // panel they rest on is selected. Not while they spring, as the browser
  // may say they stopped after every frame, nor while a finger holds them.
  const settle = (event: Event) => {
    if (gliding !== undefined || holding) return;
    const at = position();
    if (at === undefined) return;
    rest = at;
    move = null;
    reveal(Math.round(at));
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
      place();
      return () => {
        resize?.disconnect();
        element.removeEventListener('scroll', fade);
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
        place();
        clearTimeout(timer);
        timer = setTimeout(() => settle(event), REST);
      };
      // A finger lifting may leave the panels still, with no scroll after
      // it to say so: look again once they have had time to rest.
      const onDown = () => {
        holding = true;
      };
      const onUp = (event: TouchEvent) => {
        if (event.touches.length > 0) return;
        holding = false;
        clearTimeout(timer);
        timer = setTimeout(() => settle(event), REST);
      };
      element.addEventListener('scroll', onScroll, { passive: true });
      element.addEventListener('touchstart', onDown, { passive: true });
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
                rest = index;
                scrollTo(index, 'instant');
              }
              place();
            });
      resize?.observe(element);
      return () => {
        clearTimeout(timer);
        resize?.disconnect();
        element.removeEventListener('scroll', onScroll);
        element.removeEventListener('touchstart', onDown);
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
      const behavior: ScrollBehavior =
        first || reducedMotion() ? 'instant' : 'smooth';
      const index = panels().findIndex((panel) => valueOf(panel) === next);
      const at = position();
      if (index >= 0) {
        if (first) {
          rest = index;
          scrollTo(index, 'instant');
        } else if (at !== undefined && Math.round(at) !== index) {
          // A press: the row goes from where it is to the pressed tab,
          // over the whole way the panels go.
          rest = at;
          if (list !== null) {
            move = { from: at, start: list.scrollLeft, to: index };
          }
          if (behavior === 'instant') scrollTo(index, 'instant');
          else springTo(index);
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
