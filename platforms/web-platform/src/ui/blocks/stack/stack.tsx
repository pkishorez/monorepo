import {
  GestureProvider,
  GestureZone,
  useBackSwipe,
} from '@kestack/use-gesture';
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
import {
  DIM_CLASS,
  FADE,
  LAYER_CLASS,
  POP,
  PUSH,
  STACK_CLASS,
  UNDER_SHIFT,
} from './styles.ts';

/*
 * A stack of screens, as a phone app has: the top screen, and the real
 * screen below it drawn underneath, inert, shifted a quarter to the left
 * and dimmed. A swipe right from anywhere on the top screen drags it off
 * 1:1 and brings the one below forward with it; that is use-gesture's
 * `useBackSwipe`. The back button runs the same leave from rest. A push
 * slides the new screen in from the right over the old one; a back the
 * stack did not start itself, the browser's or the system's, slides the
 * screen that was on top off from rest, drawn from a copy of it taken
 * as it went.
 *
 * The app tells the stack which screen is on top (`screen`, a key that
 * changes on every move), how it got there (`move`), what is below
 * (`below`), and how to go back (`onBack`). It moves nothing itself.
 */

export type StackMove = 'push' | 'back' | 'none';

type Shared = {
  /** Whether a screen is below the top one, so back can show it. */
  readonly hasBelow: boolean;
  /** Takes the top screen off from rest, then calls the stack's `onBack`. */
  readonly back: () => void;
  /** What the top screen says of the swipe: off while a sheet covers it, or where a right swipe means something else. */
  readonly allowSwipe: (allowed: boolean) => void;
  /** Whether this is the screen drawn below, which never steers the stack. */
  readonly isBelow: boolean;
};

const StackContext = createContext<Shared | null>(null);

/** The stack around a screen: whether one is below it, and back. `null` outside a Stack. */
export function useStack(): {
  readonly hasBelow: boolean;
  readonly back: () => void;
  readonly isBelow: boolean;
} | null {
  const shared = useContext(StackContext);
  return (
    shared && {
      hasBelow: shared.hasBelow,
      back: shared.back,
      isBelow: shared.isBelow,
    }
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
  /** The top screen has left: go back, as `history.back()` does. */
  readonly onBack: () => void;
  readonly className?: string;
  /** The top screen. */
  readonly children: ReactNode;
};

/** The screens: the top one, and the one below it while there is one. */
export function Stack({ className, ...props }: StackProps) {
  return (
    <GestureProvider>
      <GestureZone className={cn(STACK_CLASS, className)}>
        <Layers {...props} />
      </GestureZone>
    </GestureProvider>
  );
}

/** A move under way, that a newer one stops. */
type Moving = { readonly stop: () => void };

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

function Layers({
  screen,
  move = 'none',
  below,
  onBack,
  children,
}: Omit<StackProps, 'className'>) {
  const hasBelow = below !== undefined && below !== null && below !== false;
  const [allowed, setAllowed] = useState(true);
  const started = useRef(false);
  const latest = useRef(onBack);
  latest.current = onBack;
  const swipe = useBackSwipe({
    enabled: hasBelow && allowed,
    onBack: () => {
      started.current = true;
      latest.current();
    },
  });
  const held = useRef(swipe);
  held.current = swipe;
  const top = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const fade = useMotionValue(1);
  const enter = useRef<Moving | undefined>(undefined);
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

  useLayoutEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    enter.current?.stop();
    const taken = copy.current;
    copy.current = null;
    const { x, reset } = held.current;
    if (started.current) {
      started.current = false;
      reset();
      return;
    }
    if (move === 'push') {
      enter.current = slideIn(x, fade, top, under);
      return;
    }
    reset();
    if (move === 'back' && taken && ghost.current)
      enter.current = slideOut(taken, ghost.current, x, top);
  }, [screen, move, fade]);

  useEffect(() => () => enter.current?.stop(), []);

  const back = useCallback(() => {
    if (hasBelow) held.current.back();
  }, [hasBelow]);

  const shared = useMemo<Shared>(
    () => ({ hasBelow, back, allowSwipe: setAllowed, isBelow: false }),
    [hasBelow, back],
  );
  const underneath = useMemo<Shared>(
    () => ({
      hasBelow: false,
      back: () => {},
      allowSwipe: () => {},
      isBelow: true,
    }),
    [],
  );

  return (
    <>
      {hasBelow && (
        <motion.div
          ref={under}
          inert
          aria-hidden
          data-stack-layer="below"
          style={{ x: underX }}
          className={LAYER_CLASS}
        >
          <StackContext value={underneath}>{below}</StackContext>
          <motion.div style={{ opacity: dim }} className={DIM_CLASS} />
        </motion.div>
      )}
      <motion.div
        ref={top}
        data-stack-layer="top"
        style={{ x: swipe.x, boxShadow: edge, opacity: fade }}
        className={LAYER_CLASS}
      >
        <StackContext value={shared}>
          <Keep
            screen={screen}
            take={move === 'back' && !started.current}
            onTaken={(taken) => {
              copy.current = taken;
            }}
          >
            {children}
          </Keep>
        </StackContext>
      </motion.div>
      <div ref={ghost} data-stack-layer="leaving" className="contents" />
    </>
  );
}

/** The screen that was on top, copied as it left: its elements, and where each was scrolled. */
type CopyOf = {
  readonly node: HTMLElement;
  readonly scrolled: ReadonlyArray<readonly [number, number]>;
};

/**
 * Holds the top screen, and copies it the moment before React swaps it for
 * another, when `take` says the swap is a back the stack did not start:
 * only then is the screen leaving gone before it could be moved.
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

function slideOut(
  taken: CopyOf,
  host: HTMLElement,
  x: MotionValue<number>,
  top: RefObject<HTMLDivElement | null>,
): Moving {
  const width = top.current?.offsetWidth || innerWidth;
  const layer = document.createElement('div');
  layer.className = LAYER_CLASS;
  layer.setAttribute('inert', '');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.boxShadow = 'var(--elevation-edge)';
  layer.appendChild(taken.node);
  host.appendChild(layer);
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
    const fading = animate(opacity, 0, { ...FADE, onComplete: done });
    return {
      stop: () => {
        fading.stop();
        done();
      },
    };
  }
  const under = -width * (UNDER_SHIFT / 100);
  const coming = animate(x, [under, 0], { ...POP });
  const away = motionValue(0);
  away.on('change', (now) => {
    layer.style.transform = `translateX(${now}px)`;
  });
  const leaving = animate(away, width, { ...POP, onComplete: done });
  return {
    stop: () => {
      coming.stop();
      leaving.stop();
      x.jump(0);
      done();
    },
  };
}
