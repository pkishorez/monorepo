import {
  GestureProvider,
  GestureZone,
  tension,
  useGesture,
  useSwipe,
} from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { ChevronDownIcon, PauseIcon, PlayIcon, XIcon } from 'lucide-react';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../components/button/index.ts';
import { cn, feedback, SPRING } from '../../foundations/index.ts';
import {
  type Geometry,
  NO_GEOMETRY,
  nearly,
  place,
  PULL,
  travel,
} from './rules.ts';
import {
  BAND_CLASS,
  BOX_CLASS,
  BUTTONS_CLASS,
  CHEVRON_CLASS,
  DETAILS_CLASS,
  DIM_CLASS,
  HEAD_CLASS,
  LINE_CLASS,
  MINI_CLASS,
  MINI_LINE_CLASS,
  MINI_TITLE_CLASS,
  OPEN_CLASS,
  PAGE_CLASS,
  PLAYER_CLASS,
  ROOT_CLASS,
  SLOT_CLASS,
  STAGE_CLASS,
  TITLE_CLASS,
  WORDS_CLASS,
} from './styles.ts';

const LEAVES = SPRING;

const COMES = { ...SPRING, visualDuration: 0.25 } as const;

const FADES = { duration: 0.2, ease: [0.32, 0.72, 0, 1] } as const;

const LARGE = '(min-width: 48rem)';

const LIFT_ON_LARGE = 24;

const OVER =
  '[role="dialog"]:not([data-slot="watch-page"]), [role="alertdialog"], [role="menu"], [role="listbox"]';

const matches = (query: string) =>
  typeof window !== 'undefined' && window.matchMedia?.(query).matches === true;

const still = () =>
  typeof window === 'undefined' ||
  window.matchMedia === undefined ||
  matches('(prefers-reduced-motion: reduce)');

const radiusOf = (element: Element) =>
  Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

export type WatchProps = {
  /**
   * The player, such as a `<video>`.
   *
   * It is drawn once and moved, never drawn again, so it keeps playing as
   * the page minimizes and opens.
   */
  readonly video: ReactNode;
  /** What is playing, at the top of the details and in the mini player. */
  readonly title: string;
  /** One line under the title, such as who made it and when. */
  readonly line?: ReactNode | undefined;
  /** Whether it is the mini player rather than the page: the app keeps it. */
  readonly minimized?: boolean | undefined;
  /** Where it starts when the app does not keep `minimized`: the page. */
  readonly defaultMinimized?: boolean | undefined;
  /** A swipe, a press, or Escape minimized it, or a press opened it again. */
  readonly onMinimizedChange?: ((minimized: boolean) => void) | undefined;
  /**
   * The mini player was swiped down or its close pressed.
   *
   * It runs once the mini player looks gone: stop drawing the Watch here.
   */
  readonly onClose: () => void;
  /** Where it is put: the end of `<body>` by default. */
  readonly container?: HTMLElement | null | undefined;
  /** For the frame around the app, to give the page other edges to keep to. */
  readonly pageClassName?: string | undefined;
  /** What scrolls under the title: actions, a description, anything. */
  readonly children?: ReactNode | undefined;
};

type Moving = ReadonlyArray<AnimationPlaybackControls>;

/**
 * A video's own page, as YouTube's: the video pinned at the top and its
 * details scrolling under it.
 *
 * Swiped down, or minimized with its chevron or Escape, it shrinks into a
 * mini player at the bottom that keeps playing over the app. A press on the
 * mini player, or a swipe up, opens it again, and a swipe down or its close
 * ends it.
 */
export function Watch({
  video,
  title,
  line,
  minimized: kept,
  defaultMinimized = false,
  onMinimizedChange,
  onClose,
  container,
  pageClassName,
  children,
}: WatchProps) {
  const [own, setOwn] = useState(defaultMinimized);
  const minimized = kept ?? own;
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setTarget(container ?? document.body);
  }, [container]);
  if (target === null) return null;
  return createPortal(
    <GestureProvider>
      <Screen
        video={video}
        title={title}
        line={line}
        minimized={minimized}
        onMinimizedChange={(next) => {
          if (kept === undefined) setOwn(next);
          onMinimizedChange?.(next);
        }}
        onClose={onClose}
        pageClassName={pageClassName}
      >
        {children}
      </Screen>
    </GestureProvider>,
    target,
  );
}

type ScreenProps = Omit<
  WatchProps,
  'minimized' | 'defaultMinimized' | 'container' | 'onMinimizedChange'
> & {
  readonly minimized: boolean;
  readonly onMinimizedChange: (minimized: boolean) => void;
};

function Screen(props: ScreenProps) {
  const { video, title, line, minimized, pageClassName, children } = props;
  const latest = useRef(props);
  latest.current = props;

  const page = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const open = useRef<HTMLButtonElement>(null);

  const shrunk = useMotionValue(minimized ? 1 : 0);
  const rise = useMotionValue(0);
  const sink = useMotionValue(0);
  const shown = useMotionValue(1);
  const geometry = useMotionValue<Geometry>(NO_GEOMETRY);

  const heading = useRef<0 | 1>(minimized ? 1 : 0);
  const moving = useRef<Moving>([]);
  const [closing, setClosing] = useState(false);
  const ending = useRef(false);

  const stop = () => {
    for (const each of moving.current) each.stop();
    moving.current = [];
  };

  const measure = () => {
    const full = stage.current;
    const small = slot.current;
    if (full === null || small === null) return;
    const a = full.getBoundingClientRect();
    const b = small.getBoundingClientRect();
    geometry.set({
      full: {
        left: a.left,
        top: a.top - rise.get(),
        width: a.width,
        height: a.height,
        radius: radiusOf(full),
      },
      mini: {
        left: b.left,
        top: b.top - sink.get(),
        width: b.width,
        height: b.height,
        radius: radiusOf(small),
      },
    });
  };

  const fadeIn = () => {
    shown.jump(0);
    moving.current = [...moving.current, animate(shown, 1, FADES)];
  };

  const go = (
    to: 0 | 1,
    how: 'jump' | typeof LEAVES | typeof COMES,
    velocity = 0,
  ) => {
    heading.current = to;
    stop();
    measure();
    if (how === 'jump' || still()) {
      shrunk.jump(to);
      rise.jump(0);
      sink.jump(0);
      shown.jump(1);
      if (how !== 'jump') fadeIn();
      return;
    }
    moving.current = [
      animate(shrunk, to, { ...how, velocity }),
      animate(rise, 0, LEAVES),
      animate(sink, 0, LEAVES),
      animate(shown, 1, FADES),
    ];
  };

  const change = (to: boolean) => {
    if (to !== minimized) latest.current.onMinimizedChange(to);
  };

  const minimize = (how: 'jump' | typeof LEAVES = LEAVES, velocity = 0) => {
    go(1, how, velocity);
    change(true);
  };

  const expand = (velocity = 0) => {
    go(0, COMES, velocity);
    change(false);
  };

  const close = (velocity = 0) => {
    if (ending.current) return;
    ending.current = true;
    setClosing(true);
    stop();
    measure();
    const gone = () => latest.current.onClose();
    if (still()) {
      const fade = animate(shown, 0, { ...FADES, duration: 0.15 });
      moving.current = [fade];
      nearly(shown, 0, gone);
      return;
    }
    const top = mini.current?.getBoundingClientRect().top ?? 0;
    const below = Math.max(innerHeight - top + sink.get(), 1);
    nearly(sink, below, gone);
    moving.current = [animate(sink, below, { ...LEAVES, velocity })];
  };

  useLayoutEffect(() => {
    measure();
    const watch =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(() => measure());
    if (stage.current !== null) watch?.observe(stage.current);
    if (slot.current !== null) watch?.observe(slot.current);
    addEventListener('resize', measure);
    return () => {
      watch?.disconnect();
      removeEventListener('resize', measure);
    };
  }, []);

  useLayoutEffect(() => {
    if (heading.current === 1) return;
    if (still()) return fadeIn();
    if (matches(LARGE)) {
      rise.jump(LIFT_ON_LARGE);
      shown.jump(0);
      moving.current = [animate(rise, 0, COMES), animate(shown, 1, FADES)];
      return;
    }
    rise.jump(Math.max(innerHeight - geometry.get().full.top, 0));
    moving.current = [animate(rise, 0, COMES)];
  }, []);

  useLayoutEffect(() => {
    const to = minimized ? 1 : 0;
    if (heading.current === to) return;
    go(to, minimized ? LEAVES : COMES);
  }, [minimized]);

  useEffect(() => {
    const focused = document.activeElement;
    if (minimized) {
      if (page.current?.contains(focused)) open.current?.focus();
      return;
    }
    if (!page.current?.contains(focused))
      page.current?.focus({ preventScroll: true });
  }, [minimized]);

  useEffect(() => {
    if (minimized || closing) return;
    const pressed = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.isComposing ||
        event.defaultPrevented ||
        document.fullscreenElement != null ||
        document.querySelector(OVER) !== null
      )
        return;
      event.preventDefault();
      minimize('jump');
    };
    addEventListener('keydown', pressed);
    return () => removeEventListener('keydown', pressed);
  });

  useEffect(() => () => stop(), []);

  const drag: DragProps = {
    shrunk,
    rise,
    sink,
    geometry,
    heading,
    ending,
    stop,
    measure,
    miniHeight: () => mini.current?.offsetHeight || 64,
    minimize: (velocity) => minimize(LEAVES, velocity),
    expand,
    settle: (to, velocity) => go(to, LEAVES, velocity),
    close,
    home: (velocity) => {
      stop();
      moving.current = [animate(sink, 0, { ...LEAVES, velocity })];
    },
  };

  const frame = useTransform(() =>
    place(
      geometry.get(),
      shrunk.get(),
      rise.get() + (sink.get() - rise.get()) * shrunk.get(),
    ),
  );
  const pageOpacity = useTransform(
    () => shown.get() * clamp(1.6 * (1 - shrunk.get())),
  );
  const detailsY = useTransform(() => travel(geometry.get()) * shrunk.get());
  const detailsOpacity = useTransform(() => clamp(1 - 2.5 * shrunk.get()));
  const miniOpacity = useTransform(
    () => shown.get() * clamp(2 * shrunk.get() - 1),
  );
  const boxLeft = useTransform(() => geometry.get().full.left);
  const boxTop = useTransform(() => geometry.get().full.top);
  const boxWidth = useTransform(() => geometry.get().full.width);
  const boxHeight = useTransform(() => geometry.get().full.height);
  const boxX = useTransform(() => frame.get().x);
  const boxY = useTransform(() => frame.get().y);
  const boxScale = useTransform(() => frame.get().scale);
  const boxRadius = useTransform(() => frame.get().radius);
  const chevronOpacity = useTransform(() => clamp(1 - 3 * shrunk.get()));

  const full = !minimized;
  const state = {
    'data-minimized': minimized ? '' : undefined,
    'data-full': full ? '' : undefined,
    'data-closing': closing ? '' : undefined,
  };

  return (
    <GestureZone trapped data-slot="watch" className={ROOT_CLASS}>
      <Drag {...drag} />
      <motion.div
        aria-hidden="true"
        style={{ opacity: pageOpacity }}
        onClick={() => minimize()}
        className={cn(DIM_CLASS, minimized ? '' : 'pointer-events-auto')}
      />
      <motion.div
        ref={page}
        data-slot="watch-page"
        role={full ? 'dialog' : undefined}
        aria-modal={full ? true : undefined}
        aria-label={full ? title : undefined}
        aria-hidden={full ? undefined : true}
        inert={!full || closing}
        tabIndex={-1}
        {...state}
        style={{ y: rise, opacity: pageOpacity }}
        className={cn(
          PAGE_CLASS,
          full ? 'pointer-events-auto' : '',
          pageClassName,
        )}
      >
        <div className={BAND_CLASS}>
          <div ref={stage} data-slot="watch-stage" className={STAGE_CLASS} />
        </div>
        <motion.div
          style={{ y: detailsY, opacity: detailsOpacity }}
          className={DETAILS_CLASS}
        >
          <div className={HEAD_CLASS}>
            <h2 className={TITLE_CLASS}>{title}</h2>
            {line === undefined ? null : (
              <div className={LINE_CLASS}>{line}</div>
            )}
          </div>
          {children}
        </motion.div>
      </motion.div>

      <motion.div
        ref={mini}
        data-slot="watch-mini"
        role="region"
        aria-label="Now playing"
        aria-hidden={minimized ? undefined : true}
        inert={!minimized || closing}
        {...state}
        style={{ y: sink, opacity: miniOpacity }}
        className={MINI_CLASS}
      >
        <button
          ref={open}
          type="button"
          aria-label={`Open ${title}`}
          onClick={() => expand()}
          className={OPEN_CLASS}
        >
          <div ref={slot} data-slot="watch-slot" className={SLOT_CLASS} />
          <div className={WORDS_CLASS}>
            <span className={MINI_TITLE_CLASS}>{title}</span>
            {line === undefined ? null : (
              <span className={MINI_LINE_CLASS}>{line}</span>
            )}
          </div>
        </button>
        <div className={BUTTONS_CLASS}>
          <PlayPause box={box} video={video} />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={() => close()}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      </motion.div>

      <motion.div
        ref={box}
        data-slot="watch-video"
        {...state}
        style={{
          left: boxLeft,
          top: boxTop,
          width: boxWidth,
          height: boxHeight,
          x: boxX,
          y: boxY,
          scale: boxScale,
          borderRadius: boxRadius,
          opacity: shown,
          originX: 0,
          originY: 0,
        }}
        className={BOX_CLASS}
      >
        <div className={PLAYER_CLASS}>{video}</div>
        <motion.div
          style={{ opacity: chevronOpacity }}
          inert={!full || closing}
          className={CHEVRON_CLASS}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="Minimize"
            onClick={() => minimize()}
            className="rounded-full"
          >
            <ChevronDownIcon aria-hidden="true" />
          </Button>
        </motion.div>
      </motion.div>
    </GestureZone>
  );
}

function PlayPause({
  box,
  video,
}: {
  readonly box: { readonly current: HTMLDivElement | null };
  readonly video: ReactNode;
}) {
  const [player, setPlayer] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const found = box.current?.querySelector('video') ?? null;
    setPlayer(found);
    if (found === null) return;
    const sync = () => setPlaying(!found.paused);
    sync();
    found.addEventListener('play', sync);
    found.addEventListener('pause', sync);
    return () => {
      found.removeEventListener('play', sync);
      found.removeEventListener('pause', sync);
    };
  }, [box, video]);
  if (player === null) return null;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={playing ? 'Pause' : 'Play'}
      onClick={() => {
        if (player.paused) void player.play().catch(() => {});
        else player.pause();
      }}
    >
      {playing ? (
        <PauseIcon aria-hidden="true" />
      ) : (
        <PlayIcon aria-hidden="true" />
      )}
    </Button>
  );
}

type DragProps = {
  readonly shrunk: MotionValue<number>;
  readonly rise: MotionValue<number>;
  readonly sink: MotionValue<number>;
  readonly geometry: MotionValue<Geometry>;
  readonly heading: { readonly current: 0 | 1 };
  readonly ending: { readonly current: boolean };
  readonly stop: () => void;
  readonly measure: () => void;
  readonly miniHeight: () => number;
  readonly minimize: (velocity: number) => void;
  readonly expand: (velocity: number) => void;
  readonly settle: (to: 0 | 1, velocity: number) => void;
  readonly close: (velocity: number) => void;
  readonly home: (velocity: number) => void;
};

function Drag(drag: DragProps) {
  const latest = useRef(drag);
  latest.current = drag;
  const active = useRef<'down' | 'up' | null>(null);
  const was = useRef<0 | 1>(0);
  const base = useRef(0);
  const moved = useRef(false);

  const start = (way: 'down' | 'up') => {
    const { stop, measure, heading, shrunk, sink, geometry } = latest.current;
    stop();
    measure();
    active.current = way;
    moved.current = true;
    was.current = heading.current;
    const span = travel(geometry.get());
    base.current =
      way === 'down'
        ? was.current === 0
          ? shrunk.get() * span
          : sink.get()
        : was.current === 1
          ? (1 - shrunk.get()) * span
          : 0;
  };

  const follow = (way: 'down' | 'up', along: number) => {
    if (active.current !== way) return;
    const { shrunk, rise, sink, geometry } = latest.current;
    const span = travel(geometry.get());
    const at = base.current + along;
    if (way === 'down' && was.current === 0) {
      if (at >= 0) {
        rise.set(0);
        shrunk.set(Math.min(at / span, 1));
      } else {
        shrunk.set(0);
        rise.set(tension(at, PULL));
      }
      return;
    }
    if (way === 'down') {
      sink.set(at >= 0 ? at : tension(at, PULL));
      return;
    }
    if (was.current === 1 && at <= span) {
      rise.set(0);
      shrunk.set(Math.max(1 - at / span, 0));
      return;
    }
    shrunk.set(0);
    rise.set(-tension(was.current === 1 ? at - span : at, PULL));
  };

  const isPageRising = (way: 'down' | 'up') =>
    way === 'up' && was.current === 0;

  const wayToGo = (way: 'down' | 'up') => {
    const { geometry, miniHeight } = latest.current;
    const span =
      way === 'down' && was.current === 1
        ? miniHeight()
        : travel(geometry.get());
    return { span, from: base.current };
  };

  const release = (way: 'down' | 'up', goes: boolean, velocity = 0) => {
    if (active.current !== way) return;
    active.current = null;
    const { geometry, ...act } = latest.current;
    const speed = velocity / travel(geometry.get());
    if (isPageRising(way)) return act.settle(0, 0);
    if (way === 'up') return goes ? act.expand(-speed) : act.settle(1, speed);
    if (was.current === 0)
      return goes ? act.minimize(speed) : act.settle(0, -speed);
    return goes ? act.close(velocity) : act.home(velocity);
  };

  const options = (way: 'down' | 'up') => ({
    direction: way,
    fingers: 1,
    travel: () => wayToGo(way),
    onPass: () => {
      if (!isPageRising(way)) feedback('pass');
    },
    enabled: !drag.ending.current,
    onStart: () => start(way),
    onCommit: (at: SwipeRelease) => release(way, true, at.velocity),
    onCancel: (_reason: unknown, at?: SwipeRelease) =>
      release(way, false, at?.velocity),
  });

  const down = useSwipe(options('down'));
  const up = useSwipe(options('up'));

  useGesture({
    onStart: () => {
      moved.current = false;
    },
    onEnd: (_pointers, end) => {
      if (moved.current) end.preventClick();
      moved.current = false;
    },
  });

  useEffect(
    () => down.along.on('change', (along) => follow('down', along)),
    [down.along],
  );
  useEffect(
    () => up.along.on('change', (along) => follow('up', along)),
    [up.along],
  );

  return null;
}
