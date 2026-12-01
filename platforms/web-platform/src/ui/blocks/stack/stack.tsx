import {
  GestureProvider,
  GestureZone,
  useBackSwipe,
  useForwardSwipe,
} from '@kestack/use-gesture';
import type {
  BackSwipeLeave,
  ForwardSwipeCome,
} from '@kestack/use-gesture/types';
import {
  animate,
  motion,
  motionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import type { MotionValue } from 'motion/react';
import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { cn } from '../../foundations/index.ts';
import { overlayOpen, useWide, wideNow } from './frame.ts';
import { useInShell, useShellColumn } from '../shell/index.ts';
import {
  COLUMN_LAYER_CLASS,
  DIM_CLASS,
  EMPTY_CLASS,
  FADE,
  HIDDEN_LAYER_CLASS,
  LAYER_CLASS,
  LEAVING_CLASS,
  MAIN_LAYER_CLASS,
  POP,
  PUSH,
  STACK_CLASS,
  STILL_LAYER_CLASS,
  UNDER_SHIFT,
  WIDE_FADE,
} from './styles.ts';

/*
 * A stack of screens, as a phone app has: the top screen, and the real
 * screen below it drawn underneath, inert, shifted a quarter to the left
 * and dimmed. A swipe right from anywhere on the top screen drags it off
 * 1:1 and brings the one below forward with it; that is use-gesture's
 * `useBackSwipe`. The back button runs the same leave from rest. A push
 * slides the new screen in from the right over the old one.
 *
 * Every back, a swipe's, the button's, the browser's or the system's,
 * goes back at once: the screen below is the top one, live, from that
 * moment, so a second swipe takes it while the first is still sliding
 * off. The screen leaving is a copy of it taken as it went, sliding on
 * from where it was let go.
 *
 * With `ahead` and `onForward`, the screen just gone back from waits off
 * to the right, and a swipe left draws it back in 1:1, covering the top
 * screen as the top one covers the screen below; let go past half and it
 * comes, the app going forward to it. Without them a swipe left is left
 * to whatever else wants it.
 *
 * Each screen keeps where it was scrolled, by its key: the screen drawn
 * below, the one ahead, and a screen gone back to all open where they
 * were left. The stack follows the keys through its moves to know which
 * screen each layer holds.
 *
 * The app tells the stack which screen is on top (`screen`, a key that
 * changes on every move), how it got there (`move`), what is below
 * (`below`), and how to go back (`onBack`). It moves nothing itself.
 *
 * From WIDE the layers stand side by side instead, in the same DOM order
 * and never moved between parents: a layer holding a `StackScreen
 * column` (it says so itself) is the left column, the top layer holding
 * any other screen is the main area, and a below layer holding no column
 * is not drawn. With a column on top, `empty` fills the main area. No
 * swipe and no slide; a move to a main screen fades it in over 120ms.
 */

export type StackMove = 'push' | 'back' | 'none';

type Shared = {
  /** Whether a screen is below the top one, so back can show it. */
  readonly hasBelow: boolean;
  /** Takes the top screen off from rest, then calls the stack's `onBack`. */
  readonly back: () => void;
  /** Whether a screen waits ahead, so forward can bring it back. */
  readonly hasAhead: boolean;
  /** Brings the screen ahead in, as a swipe left would, through the stack's `onForward`. */
  readonly forward: () => void;
  /** What the top screen says of the swipe: off while a sheet covers it, or where a right swipe means something else. */
  readonly allowSwipe: (allowed: boolean) => void;
  /** Whether this is a screen drawn below or ahead, which never steers the stack. */
  readonly isBelow: boolean;
  /** The key of the screen this layer holds, when the stack knows it. */
  readonly key: string | undefined;
  /** Where each screen was scrolled, by key. */
  readonly scrolled: Map<string, number>;
  /** From WIDE, whether the screen below stands as the column beside this one. */
  readonly belowIsColumn: boolean;
  /** Whether this layer is drawn from WIDE, inside every stack around it. */
  readonly shown: boolean;
  /** Whether its screen is live: on top, or standing as the column. It keeps its scroll then. */
  readonly live: boolean;
  /** Tells the stack this layer holds a column screen, until the returned undo runs. */
  readonly column: () => () => void;
};

const StackContext = createContext<Shared | null>(null);

/**
 * The stack around a screen: whether one is below it and back, whether
 * one waits ahead and forward, for a button that does what a swipe does.
 * `null` outside a Stack.
 */
export function useStack(): {
  readonly hasBelow: boolean;
  readonly back: () => void;
  readonly hasAhead: boolean;
  readonly forward: () => void;
  readonly isBelow: boolean;
  /** True from WIDE while the screen below stands as the column beside this one. */
  readonly belowIsColumn: boolean;
} | null {
  const shared = useContext(StackContext);
  return (
    shared && {
      hasBelow: shared.hasBelow,
      back: shared.back,
      hasAhead: shared.hasAhead,
      forward: shared.forward,
      isBelow: shared.isBelow,
      belowIsColumn: shared.belowIsColumn,
    }
  );
}

/**
 * For a column of a screen's own, a `StackAside` or a `SidebarPanel`:
 * while `on`, and while its layer is drawn, the Shell around draws its
 * rail.
 */
export function useColumnOnScreen(on: boolean): void {
  const shown = useContext(StackContext)?.shown ?? true;
  useShellColumn(on && shown);
}

/** For a `StackScreen column`: tells its layer it holds a column, and the Shell one is on screen. */
export function useStackColumn(on: boolean): void {
  const mark = useContext(StackContext)?.column;
  useLayoutEffect(() => {
    if (!on || !mark) return;
    return mark();
  }, [on, mark]);
  useColumnOnScreen(on);
}

/** Whether this layer is drawn from WIDE: a hidden one's keys are off. */
export const useStackShown = (): boolean =>
  useContext(StackContext)?.shown ?? true;

/**
 * For a screen's scroller: where its screen was last scrolled, and a way
 * to keep where it is now. Nothing outside a Stack, or where the stack
 * doesn't know the screen.
 */
export function useStackScroll(): {
  readonly restore: () => number;
  readonly keep: (top: number) => void;
} {
  const shared = useContext(StackContext);
  const key = shared?.key;
  const scrolled = shared?.scrolled;
  const live = shared?.live ?? false;
  return useMemo(
    () => ({
      restore: () => (key === undefined ? 0 : (scrolled?.get(key) ?? 0)),
      keep: (top: number) => {
        if (key !== undefined && live) scrolled?.set(key, top);
      },
    }),
    [key, scrolled, live],
  );
}

/** For a screen: says whether its swipe is on, while it is the top one. */
export function useStackSwipe(allowed: boolean): void {
  const shared = useContext(StackContext);
  const allow = shared?.isBelow ? undefined : shared?.allowSwipe;
  useEffect(() => {
    if (!allow) return;
    allow(allowed);
    return () => allow(true);
  }, [allow, allowed]);
}

export type StackProps = {
  /** The key of the screen on top; a new key is a move. */
  readonly screen: string;
  /** How the app came to `screen`: a push slides it in, a back slides the old one off. */
  readonly move?: StackMove;
  /** The screen below the top one, or nothing on the first screen. */
  readonly below?: ReactNode;
  /**
   * From WIDE, whether a `column` screen below may stand beside the top one:
   * only when the top one belongs to it, as a list's item does. Below WIDE
   * the screen below is drawn under the top one whatever this says.
   */
  readonly beside?: boolean;
  /** The top screen has left: go back, as `history.back()` does. */
  readonly onBack: () => void;
  /**
   * The screen just gone back from, to bring back with a swipe left: give
   * it with `onForward`, or neither. While both are given, a swipe left
   * from anywhere draws it in.
   */
  readonly ahead?: ReactNode;
  /** The screen ahead has come: go forward to it, as `history.forward()` does, with `move` a push. */
  readonly onForward?: () => void;
  /** From WIDE, what fills the main area while a `column` screen is on top. */
  readonly empty?: ReactNode;
  readonly className?: string;
  /** The top screen. */
  readonly children: ReactNode;
};

/** The screens: the top one, and the one below it while there is one. */
export function Stack({ className, ...props }: StackProps) {
  const inShell = useInShell();
  return (
    <GestureProvider>
      <GestureZone className={cn(STACK_CLASS, inShell && 'h-full', className)}>
        <Layers {...props} />
      </GestureZone>
    </GestureProvider>
  );
}

/**
 * The keys of the screens, as the stack has seen them come and go: those
 * up to the top one, and those gone back from, the nearest last. A push
 * to the nearest one ahead is going forward to it; any other push leaves
 * nothing ahead. Any other move to a screen already in the trail is a
 * back to it, whatever the app calls it; to a new one, it replaces the
 * top.
 */
type Trail = {
  readonly at: string;
  readonly keys: ReadonlyArray<string>;
  readonly ahead: ReadonlyArray<string>;
};

const follow = (trail: Trail, screen: string, move: StackMove): Trail => {
  if (trail.at === screen) return trail;
  const { keys, ahead } = trail;
  if (move === 'push')
    return ahead.at(-1) === screen
      ? { at: screen, keys: [...keys, screen], ahead: ahead.slice(0, -1) }
      : { at: screen, keys: [...keys, screen], ahead: [] };
  const found = keys.lastIndexOf(screen);
  if (found >= 0)
    return {
      at: screen,
      keys: keys.slice(0, found + 1),
      ahead: [...ahead, ...keys.slice(found + 1).reverse()],
    };
  return { at: screen, keys: [...keys.slice(0, -1), screen], ahead };
};

/** A move under way, that a newer one stops. */
type Moving = { readonly stop: () => void };

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

const drawn = (node: ReactNode) =>
  node !== undefined && node !== null && node !== false;

function Layers({
  screen,
  move = 'none',
  below,
  onBack,
  ahead,
  onForward,
  empty,
  beside = true,
  children,
}: Omit<StackProps, 'className'>) {
  const hasBelow = drawn(below);
  const hasAhead = drawn(ahead) && onForward !== undefined;
  const wide = useWide();
  const shownAround = useContext(StackContext)?.shown ?? true;
  // What each layer holds, as its screens say: a column, or not.
  const [belowColumns, setBelowColumns] = useState(0);
  const [topColumns, setTopColumns] = useState(0);
  // The same for the top, read at once by a move, before React has drawn again.
  const topColumnsNow = useRef(0);
  const markBelow = useCallback(() => {
    setBelowColumns((count) => count + 1);
    return () => setBelowColumns((count) => count - 1);
  }, []);
  const markTop = useCallback(() => {
    topColumnsNow.current += 1;
    setTopColumns((count) => count + 1);
    return () => {
      topColumnsNow.current -= 1;
      setTopColumns((count) => count - 1);
    };
  }, []);
  const topIsColumn = topColumns > 0;
  // From WIDE the screen below stands as the column beside the top one.
  const belowStands = hasBelow && beside && belowColumns > 0 && !topIsColumn;
  const [allowed, setAllowed] = useState(true);
  // Set from a back or a forward until the app has moved: the stack
  // starts no second move on a screen already going, as an app's
  // `history.back()` may land a moment later.
  const [moving, setMoving] = useState(false);
  const going = useRef(false);
  const go = (then: (() => void) | undefined) => {
    if (going.current) return;
    going.current = true;
    setMoving(true);
    then?.();
  };
  const leaving = useRef<BackSwipeLeave | null>(null);
  const coming = useRef<ForwardSwipeCome | null>(null);
  const latest = useRef(onBack);
  latest.current = onBack;
  const latestForward = useRef(onForward);
  latestForward.current = onForward;
  const trail = useRef<Trail>({ at: screen, keys: [screen], ahead: [] });
  trail.current = follow(trail.current, screen, move);
  const [scrolled] = useState(() => new Map<string, number>());
  const top = useRef<HTMLDivElement>(null);
  const enter = useRef<Moving | undefined>(undefined);
  const fade = useMotionValue(1);
  const swipe = useBackSwipe({
    enabled: hasBelow && allowed && !moving && !wide,
    springOff: false,
    width: () => top.current?.offsetWidth ?? 0,
    onTake: () => {
      enter.current?.stop();
      fade.jump(1);
    },
    onBack: (leave) => {
      if (going.current) return;
      leaving.current = leave;
      go(latest.current);
    },
  });
  const held = useRef(swipe);
  held.current = swipe;
  const forward = useForwardSwipe({
    enabled: hasAhead && allowed && !moving && !wide,
    width: () => top.current?.offsetWidth ?? 0,
    onForward: (come) => {
      if (going.current) return;
      coming.current = come;
      go(latestForward.current);
    },
  });
  const heldForward = useRef(forward);
  heldForward.current = forward;
  const under = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const shown = useRef(screen);
  const copy = useRef<CopyOf | null>(null);

  const underX = useTransform(
    swipe.progress,
    (p) => `${-UNDER_SHIFT * (1 - p)}%`,
  );
  const dim = useTransform(swipe.progress, (p) => 1 - p);
  const edge = useTransform(swipe.x, (x) =>
    x > 0 ? 'var(--elevation-edge)' : 'none',
  );
  const topX = useTransform(
    [swipe.x, forward.progress],
    ([x = 0, p = 0]: Array<number>) => `calc(${x}px - ${UNDER_SHIFT * p}%)`,
  );
  const covered = forward.progress;
  const aheadX = useTransform(forward.in, (v) => `calc(100% - ${v}px)`);
  const aheadShown = useTransform(forward.in, (v) =>
    v > 0 ? 'visible' : 'hidden',
  );

  useLayoutEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    going.current = false;
    setMoving(false);
    enter.current?.stop();
    const taken = copy.current;
    copy.current = null;
    const left = leaving.current ?? { from: 0, velocity: 0 };
    leaving.current = null;
    const came = coming.current;
    coming.current = null;
    const { x, reset } = held.current;
    heldForward.current.reset();
    if (wideNow()) {
      // Side by side nothing slides: a main screen fades in, a column is there.
      ghost.current?.replaceChildren();
      reset();
      x.jump(0);
      if (move !== 'none' && topColumnsNow.current === 0)
        enter.current = fadeIn(fade, top);
      return;
    }
    if (move === 'push') {
      ghost.current?.replaceChildren();
      enter.current = came
        ? comeIn(x, top, under, came)
        : slideIn(x, fade, top, under);
      return;
    }
    reset();
    if (taken && ghost.current)
      enter.current = slideOut(taken, ghost.current, x, top, left);
  }, [screen, move, fade]);

  useEffect(() => () => enter.current?.stop(), []);

  const back = useCallback(() => {
    if (!hasBelow || going.current) return;
    // Side by side there is nothing to slide off: the app goes back at once.
    if (wideNow()) {
      going.current = true;
      setMoving(true);
      latest.current();
    } else held.current.back();
  }, [hasBelow]);
  const bringAhead = useCallback(() => {
    if (hasAhead && !going.current) go(latestForward.current);
  }, [hasAhead]);

  const shared = useMemo<Shared>(
    () => ({
      hasBelow,
      back,
      hasAhead,
      forward: bringAhead,
      allowSwipe: setAllowed,
      isBelow: false,
      key: screen,
      scrolled,
      belowIsColumn: wide && belowStands,
      shown: shownAround,
      live: true,
      column: markTop,
    }),
    [
      hasBelow,
      back,
      hasAhead,
      bringAhead,
      screen,
      scrolled,
      wide,
      belowStands,
      shownAround,
      markTop,
    ],
  );
  const belowKey = trail.current.keys.at(-2);
  const aheadKey = trail.current.ahead.at(-1);
  const underneath = useMemo<Shared>(
    () => ({
      ...still(belowKey, scrolled),
      shown: shownAround && belowStands,
      live: wide && belowStands,
      column: markBelow,
    }),
    [belowKey, scrolled, shownAround, belowStands, wide, markBelow],
  );
  const beyond = useMemo<Shared>(
    () => still(aheadKey, scrolled),
    [aheadKey, scrolled],
  );

  useColumnKeys(wide && (belowStands || topIsColumn), top);

  // Side by side, the screen below is live: it takes clicks and the keyboard.
  const live = wide && belowStands;
  return (
    <Refocus screen={screen} root={top}>
      {hasBelow && (
        <motion.div
          ref={under}
          inert={!live}
          aria-hidden={!live || undefined}
          data-stack-layer="below"
          data-column={belowColumns > 0 || undefined}
          style={{ x: underX }}
          className={cn(
            LAYER_CLASS,
            STILL_LAYER_CLASS,
            belowStands ? COLUMN_LAYER_CLASS : HIDDEN_LAYER_CLASS,
          )}
        >
          <StackContext value={underneath}>{below}</StackContext>
          <motion.div style={{ opacity: dim }} className={DIM_CLASS} />
        </motion.div>
      )}
      <motion.div
        ref={top}
        data-stack-layer="top"
        data-column={topIsColumn || undefined}
        style={{ x: topX, boxShadow: edge, opacity: fade }}
        className={cn(
          LAYER_CLASS,
          topIsColumn ? COLUMN_LAYER_CLASS : MAIN_LAYER_CLASS,
        )}
      >
        <StackContext value={shared}>
          <Keep
            screen={screen}
            take={move === 'back' || leaving.current !== null}
            onTaken={(taken) => {
              copy.current = taken;
            }}
          >
            {children}
          </Keep>
        </StackContext>
        {hasAhead && (
          <motion.div style={{ opacity: covered }} className={DIM_CLASS} />
        )}
      </motion.div>
      {hasAhead && (
        <motion.div
          inert
          aria-hidden
          data-stack-layer="ahead"
          style={{
            x: aheadX,
            visibility: aheadShown,
            boxShadow: 'var(--elevation-edge)',
          }}
          className={cn(LAYER_CLASS, STILL_LAYER_CLASS, HIDDEN_LAYER_CLASS)}
        >
          <StackContext value={beyond}>{ahead}</StackContext>
        </motion.div>
      )}
      <div ref={ghost} data-stack-layer="leaving" className={LEAVING_CLASS} />
      {drawn(empty) && (
        <div
          data-stack-empty
          data-on={topIsColumn || undefined}
          className={EMPTY_CLASS}
        >
          {empty}
        </div>
      )}
    </Refocus>
  );
}

/** The row marked current in a column standing in the stack whose top layer is `top`. */
const currentRow = (top: RefObject<HTMLElement | null>) =>
  top.current?.parentElement?.querySelector<HTMLElement>(
    '[data-place="column"] [aria-current="page"]',
  ) ?? null;

/** From WIDE, with a column on screen: Esc, with nothing open to close, takes the keyboard back to its current row. */
function useColumnKeys(on: boolean, top: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || overlayOpen())
        return;
      currentRow(top)?.focus({ preventScroll: true });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [on, top]);
}

/**
 * From WIDE, a move that takes the keyboard's place away from under it, as
 * a list going from the top layer to the column below remounts its rows,
 * gives it back to the column's current row.
 */
class Refocus extends Component<{
  readonly screen: string;
  readonly root: RefObject<HTMLElement | null>;
  readonly children: ReactNode;
}> {
  override getSnapshotBeforeUpdate(previous: { readonly screen: string }) {
    if (previous.screen === this.props.screen || !wideNow()) return null;
    const at = document.activeElement;
    return at?.closest('[data-place="column"]') ? true : null;
  }

  override componentDidUpdate(
    _previous: unknown,
    _state: unknown,
    was: true | null,
  ) {
    if (!was) return;
    const at = document.activeElement;
    if (at && at !== document.body && at.closest('[data-place="column"]'))
      return;
    currentRow(this.props.root)?.focus({ preventScroll: true });
  }

  override render() {
    return this.props.children;
  }
}

/** The context of a screen drawn below or ahead: it steers nothing, and only reads where it was scrolled. */
const still = (
  key: string | undefined,
  scrolled: Map<string, number>,
): Shared => ({
  hasBelow: false,
  back: () => {},
  hasAhead: false,
  forward: () => {},
  allowSwipe: () => {},
  isBelow: true,
  key,
  scrolled,
  belowIsColumn: false,
  shown: false,
  live: false,
  column: () => () => {},
});

/** The screen that was on top, copied as it left: its elements, and where each was scrolled. */
type CopyOf = {
  readonly node: HTMLElement;
  readonly scrolled: ReadonlyArray<readonly [number, number]>;
};

/**
 * Holds the top screen, and copies it the moment before React swaps it for
 * another, when `take` says the swap is a back: the screen leaving is gone
 * from React before it could be moved, so the copy is what slides off.
 */
class Keep extends Component<{
  readonly screen: string;
  readonly take: boolean;
  readonly onTaken: (taken: CopyOf) => void;
  readonly children: ReactNode;
}> {
  private readonly element: RefObject<HTMLDivElement | null> = {
    current: null,
  };

  override getSnapshotBeforeUpdate(previous: { readonly screen: string }) {
    const at = this.element.current;
    if (!at || previous.screen === this.props.screen || !this.props.take)
      return null;
    const all = at.querySelectorAll('*');
    const scrolled: Array<readonly [number, number]> = [];
    all.forEach((element, index) => {
      if (element.scrollTop > 0) scrolled.push([index, element.scrollTop]);
    });
    return { node: at.cloneNode(true) as HTMLElement, scrolled };
  }

  override componentDidUpdate(
    _previous: unknown,
    _state: unknown,
    taken: CopyOf | null,
  ) {
    if (taken) this.props.onTaken(taken);
  }

  override render() {
    return (
      <div ref={this.element} className="contents">
        {this.props.children}
      </div>
    );
  }
}

/** From WIDE: a main screen fades in over 120ms, or is simply there under reduced motion. */
function fadeIn(
  fade: MotionValue<number>,
  top: RefObject<HTMLDivElement | null>,
): Moving {
  if (reduced()) {
    fade.jump(1);
    return { stop: () => {} };
  }
  fade.jump(0);
  if (top.current) top.current.style.opacity = '0';
  return animate(fade, 1, WIDE_FADE);
}

function slideIn(
  x: MotionValue<number>,
  fade: MotionValue<number>,
  top: RefObject<HTMLDivElement | null>,
  under: RefObject<HTMLDivElement | null>,
): Moving {
  if (reduced()) {
    fade.jump(0);
    if (top.current) top.current.style.opacity = '0';
    return animate(fade, 1, FADE);
  }
  const width = top.current?.offsetWidth || innerWidth;
  x.jump(width);
  if (top.current) top.current.style.transform = `translateX(${width}px)`;
  if (under.current) under.current.style.transform = 'none';
  return animate(x, 0, PUSH);
}

/**
 * The screen ahead, now the top one, goes the rest of its way in from
 * where the swipe let it go, and the screen it covered goes on to its
 * place below. Under reduced motion it is simply there.
 */
function comeIn(
  x: MotionValue<number>,
  top: RefObject<HTMLDivElement | null>,
  under: RefObject<HTMLDivElement | null>,
  came: ForwardSwipeCome,
): Moving {
  const width = top.current?.offsetWidth || innerWidth;
  const from = Math.min(Math.max(width - came.from, 0), width);
  if (reduced()) {
    x.jump(0);
    return { stop: () => {} };
  }
  x.jump(from);
  if (top.current) top.current.style.transform = `translateX(${from}px)`;
  if (under.current)
    under.current.style.transform = `translateX(${(-width * UNDER_SHIFT * (1 - from / width)) / 100}px)`;
  return animate(x, 0, { ...POP, velocity: -came.velocity });
}

/**
 * The screen that was on top slides off from where it was let go, as a
 * copy in its own layer, while the new top one comes forward from where
 * the swipe had brought it. A finger stops only the one coming forward;
 * the copy slides on and goes, under any that left after it.
 */
function slideOut(
  taken: CopyOf,
  host: HTMLElement,
  x: MotionValue<number>,
  top: RefObject<HTMLDivElement | null>,
  left: BackSwipeLeave,
): Moving {
  const width = top.current?.offsetWidth || innerWidth;
  const from = Math.min(Math.max(left.from, 0), width);
  const layer = document.createElement('div');
  layer.className = LAYER_CLASS;
  layer.setAttribute('inert', '');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.boxShadow = 'var(--elevation-edge)';
  layer.style.transform = `translateX(${from}px)`;
  layer.appendChild(taken.node);
  host.insertBefore(layer, host.firstChild);
  const all = taken.node.querySelectorAll('*');
  for (const [index, scrollTop] of taken.scrolled) {
    const element = all[index];
    if (element) element.scrollTop = scrollTop;
  }
  const done = () => layer.remove();
  if (reduced()) {
    const opacity = motionValue(1);
    opacity.on('change', (now) => {
      layer.style.opacity = String(now);
    });
    animate(opacity, 0, { ...FADE, onComplete: done });
    return { stop: () => {} };
  }
  const under = -width * (UNDER_SHIFT / 100) * (1 - from / width);
  x.jump(under);
  if (top.current) top.current.style.transform = `translateX(${under}px)`;
  const coming = animate(x, 0, {
    ...POP,
    velocity: left.velocity * (UNDER_SHIFT / 100),
  });
  const away = motionValue(from);
  away.on('change', (now) => {
    layer.style.transform = `translateX(${now}px)`;
  });
  animate(away, width, { ...POP, velocity: left.velocity, onComplete: done });
  return { stop: () => coming.stop() };
}
