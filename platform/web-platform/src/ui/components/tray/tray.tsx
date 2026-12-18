import { GestureProvider, GestureZone, tension } from '@kestack/use-gesture';
import { bindPersistentLayer } from '@ui-sdk/core';
import { ChevronDownIcon, Maximize2Icon, Minimize2Icon } from 'lucide-react';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  type MotionStyle,
  useMotionValue,
} from 'motion/react';
import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { cn, SPRING } from '../../foundations/index.ts';
import { Button } from '../button/index.ts';
import {
  CLOSES,
  nearly,
  OPENS,
  SHEET_GRIP,
  still,
  useLarge,
  SELECTABLE,
} from '../shared/index.ts';
import { type Drag, SwipeUpDown } from './drag.tsx';
import { type Under, UnderContext } from './over.ts';
import { restOf, stopsOf, type Stops, type TraySize } from './stops.ts';
import {
  BODY_CLASS,
  COLUMN_CLASS,
  FRAME_CLASS,
  HEAD_CLASS,
  HEAD_SLOT_CLASS,
  PHONE_CLASS,
  REST_CLASS,
  SCROLL_CLASS,
  SHEET_CLASS,
  ZONE_CLASS,
} from './styles.ts';

const PULL = 24;

const NO_STOPS: Stops = { full: 0, half: 0, min: Number.MAX_SAFE_INTEGER };

const hasFocus = (element: HTMLElement | null) =>
  document.activeElement === document.body ||
  element?.contains(document.activeElement) === true;

const focusOn = (element: HTMLElement | null | undefined) =>
  element?.focus({ preventScroll: true });

export type TrayProps = {
  /** What it is called, for screen readers. */
  readonly label: string;
  /**
   * How much of the screen it takes.
   *
   * On a desktop `half` and `full` are the same column.
   */
  readonly size: TraySize;
  /** A swipe, a button or Escape asked for another size. */
  readonly onSizeChange: (size: TraySize) => void;
  /** Escape was pressed inside it, and nothing in it took the key; unset, it minimizes. */
  readonly onEscape?: (() => void) | undefined;
  /** What sits in the header, left of its buttons, such as tabs. */
  readonly head?: ReactNode;
  /** What stands in a corner in its place while it is minimized: a button that opens it. */
  readonly rest?: ReactNode;
  /** For the corner `rest` stands in, to keep it clear of what the page has there. */
  readonly restClassName?: string | undefined;
  /** Between the header and the edge: a `TrayScroll`. */
  readonly children?: ReactNode;
};

/**
 * A panel of tools beside the page, which stays in use while it is open.
 *
 * On a phone it is a sheet at the bottom, at half the screen or all of it,
 * dragged between the two and swiped down out of the way. On a desktop it is
 * a column on the right that the page makes room for. Unlike a Drawer it
 * asks nothing, dims nothing, and stays over a Dialog the page opens.
 */
export function Tray(props: TrayProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setTarget(document.body), []);
  if (target === null) return null;
  return createPortal(
    <GestureProvider>
      <Surface {...props} />
    </GestureProvider>,
    target,
  );
}

function Surface({
  label,
  size,
  onSizeChange,
  onEscape = () => onSizeChange('min'),
  head,
  rest,
  restClassName,
  children,
}: TrayProps) {
  const large = useLarge();
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const away = useMotionValue(Number.MAX_SAFE_INTEGER);
  const stops = useRef(NO_STOPS);
  const base = useRef(0);
  const thrown = useRef<number | null>(null);
  const moving = useRef<AnimationPlaybackControls | null>(null);
  const arriving = useRef<(() => void) | null>(null);
  const latest = useRef({ size, onSizeChange });
  latest.current = { size, onSizeChange };
  const [settled, setSettled] = useState<TraySize>('min');
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [covered, setCovered] = useState(false);
  const [under, setUnder] = useState(0);
  const back = useRef<Element | null>(null);
  const open = size !== 'min';

  const stop = () => {
    moving.current?.stop();
    arriving.current?.();
    moving.current = null;
    arriving.current = null;
  };

  const measure = () => {
    const at = sheet.current;
    if (at === null) return;
    stops.current = stopsOf(
      large,
      { width: at.offsetWidth, height: at.offsetHeight },
      window.innerHeight,
    );
    setUnder(stops.current.half);
  };

  const goTo = (to: TraySize, velocity: number | null) => {
    stop();
    const at = stops.current[to];
    if (still()) {
      away.jump(at);
      return setSettled(to);
    }
    arriving.current = nearly(away, at, () => setSettled(to));
    moving.current = animate(
      away,
      at,
      velocity === null
        ? to === 'min'
          ? CLOSES
          : OPENS
        : { ...SPRING, velocity },
    );
  };

  useLayoutEffect(() => {
    const at = frame.current;
    if (at === null) return;
    at.showPopover?.();
    return bindPersistentLayer(at);
  }, []);

  useLayoutEffect(() => {
    const place = () => {
      stop();
      measure();
      away.jump(stops.current[latest.current.size]);
      setSettled(latest.current.size);
    };
    place();
    addEventListener('resize', place);
    return () => {
      removeEventListener('resize', place);
      stop();
    };
  }, [large]);

  const was = useRef(size);
  useLayoutEffect(() => {
    if (was.current === size) return;
    const from = was.current;
    was.current = size;
    if (size === 'min' && hasFocus(sheet.current)) {
      focusOn(corner.current?.querySelector<HTMLElement>('button'));
    }
    if (from === 'min' && hasFocus(corner.current)) focusOn(sheet.current);
    const velocity = thrown.current;
    thrown.current = null;
    measure();
    goTo(size, velocity);
  }, [size]);

  useEffect(() => {
    if (!large || !open || settled === 'min') return;
    const page = document.body.style;
    const before = page.paddingRight;
    page.paddingRight = `${sheet.current?.offsetWidth ?? 0}px`;
    return () => {
      page.paddingRight = before;
    };
  }, [large, open, settled]);

  const over = useMemo<Under>(
    () => ({
      slot,
      hidden: () => (latest.current.size === 'half' ? stops.current.half : 0),
      cover: (on) => {
        if (on) back.current = document.activeElement;
        setCovered(on);
      },
      grow: () => latest.current.onSizeChange('full'),
    }),
    [slot],
  );

  useLayoutEffect(() => {
    if (covered || back.current === null) return;
    const to = back.current;
    back.current = null;
    if (hasFocus(slot) && to instanceof HTMLElement) focusOn(to);
  }, [covered, slot]);

  const drag: Drag = {
    start: () => {
      stop();
      base.current = away.get();
    },
    follow: (down) => {
      const at = base.current + down;
      away.set(at >= 0 ? at : tension(at, PULL));
    },
    release: (velocity) => {
      const to = restOf(away.get(), velocity, stops.current);
      if (to === latest.current.size) return goTo(to, velocity);
      thrown.current = velocity;
      latest.current.onSizeChange(to);
    },
  };

  return (
    <div ref={frame} popover="manual" data-slot="tray" className={FRAME_CLASS}>
      <div
        ref={corner}
        inert={open}
        data-away={open ? '' : undefined}
        className={cn(REST_CLASS, restClassName)}
      >
        {rest}
      </div>
      <motion.div
        ref={sheet}
        role="region"
        aria-label={label}
        tabIndex={-1}
        inert={!open}
        data-slot="tray-sheet"
        data-size={size}
        data-away={open ? undefined : ''}
        style={
          {
            [large ? 'x' : 'y']: away,
            [large ? 'y' : 'x']: 0,
            '--tray-under': large || settled === 'full' ? '0px' : `${under}px`,
          } as MotionStyle
        }
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          event.preventDefault();
          onEscape();
        }}
        className={cn(SHEET_CLASS, large ? COLUMN_CLASS : PHONE_CLASS)}
      >
        <GestureZone
          trapped
          inert={covered}
          style={large ? SELECTABLE : undefined}
          className={ZONE_CLASS}
        >
          <SwipeUpDown enabled={!large && open} drag={drag} />
          {!large && (
            <div aria-hidden="true" className={cn(SHEET_GRIP, 'mt-2.5')} />
          )}
          <div className={HEAD_CLASS}>
            <div className={HEAD_SLOT_CLASS}>{head}</div>
            {!large && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={size === 'full' ? 'Half height' : 'Full height'}
                onClick={() => onSizeChange(size === 'full' ? 'half' : 'full')}
              >
                {size === 'full' ? (
                  <Minimize2Icon aria-hidden />
                ) : (
                  <Maximize2Icon aria-hidden />
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Minimize"
              onClick={() => onSizeChange('min')}
            >
              <ChevronDownIcon aria-hidden className="md:-rotate-90" />
            </Button>
          </div>
          <div className={BODY_CLASS}>
            <UnderContext value={over}>{children}</UnderContext>
          </div>
        </GestureZone>
        <div ref={setSlot} data-slot="tray-over" className="contents" />
      </motion.div>
    </div>
  );
}

export type TrayScrollProps = ComponentProps<'div'>;

/** What scrolls in a Tray: it ends at the bottom of the screen at every size. */
export function TrayScroll({ className, ...props }: TrayScrollProps) {
  return (
    <div
      {...props}
      data-slot="tray-scroll"
      className={cn(SCROLL_CLASS, className)}
    />
  );
}
