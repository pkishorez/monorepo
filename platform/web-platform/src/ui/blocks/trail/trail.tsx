import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { useLarge } from '../../components/shared/index.ts';
import { cn } from '../../foundations/index.ts';
import { Stack, StackBack } from '../stack/index.ts';
import { Around } from './around.ts';
import { useCount, useFront } from './front.ts';
import { Later } from './later.tsx';
import { layout, type Align } from './layout.ts';
import { COMES, useDrawn, useSlide } from './slide.ts';
import {
  CONTENT_CLASS,
  FADE_CLASS,
  OUTERMOST_CLASS,
  SCREEN_CLASS,
  SCREENS_CLASS,
  STRIP_CLASS,
  STRIP_NAME_CLASS,
  TRAIL_CLASS,
} from './styles.ts';

const NAMED_UNDER = 56;
const FADES = [0, 0.3, 0.5, 0.65];

const nothing = () => {};
const never = () => false;

export type TrailProps = {
  /** What its first screen is called, written along it while it is a narrow strip: `Shelves`. */
  readonly name: string;
  /** The screen opened from this one, or nothing: a Trail of its own, with a `TrailBack` in its header. */
  readonly over?: ReactNode;
  /** What is in `over` was swiped off, or left with its `TrailBack` or Esc: take it away. */
  readonly onBack?: () => void;
  /**
   * Where the screens lie while there is room to spare.
   *
   * `start` lays them from the left. `center` keeps them all around the centre.
   * It goes on the outermost Trail, and changes nothing on a phone.
   */
  readonly align?: Align;
  /** The first screen, which stays drawn. */
  readonly children: ReactNode;
};

/**
 * Screens opened one from another, each a move of the cursor away.
 *
 * From `md` the newest is the largest, and each one before it is a step smaller
 * and lies under it. The cursor resting on one slides the later ones aside, and
 * a right-click on one closes them. On a phone it is a `Stack`, where a swipe
 * right is back. Esc goes back at every width. It needs a `GestureProvider`.
 */
export function Trail({ align = 'start', ...props }: TrailProps) {
  const isInside = useContext(Around) !== null;
  if (!useLarge())
    return (
      <Stack over={props.over} onBack={props.onBack ?? nothing}>
        {props.children}
      </Stack>
    );
  return isInside ? (
    <div data-slot="trail" className={TRAIL_CLASS}>
      <Level {...props} />
    </div>
  ) : (
    <Outermost {...props} align={align} />
  );
}

/** The button at the start of an opened screen's header: back on a phone, a cross from `md`. */
export const TrailBack = StackBack;

function Outermost({
  align,
  ...props
}: TrailProps & { readonly align: Align }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const { count, open } = useCount();
  const { front, cursor, showNewest, leaves, reached } = useFront(count);

  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    const measure = () => setRoom(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const lying = useMemo(
    () => ({
      layout: layout({ room, count, front, cursor, align }),
      front,
      count,
      isMeasured: room > 0,
      showNewest,
      leaves,
      open,
      isPlaced: never,
    }),
    [room, count, align, front, cursor, showNewest, leaves, open],
  );
  const target = lying.layout.places[0]?.left ?? 0;
  const left = useSlide(target, lying.isMeasured);
  const inside = useMemo(
    () => ({ ...lying, level: 0, left, target }),
    [lying, left, target],
  );

  return (
    <div
      ref={box}
      data-slot="trail"
      className={cn(TRAIL_CLASS, OUTERMOST_CLASS)}
      {...reached}
    >
      <motion.div
        data-slot="trail-screens"
        style={{ x: left }}
        className={SCREENS_CLASS}
      >
        <Around value={inside}>
          <Level {...props} isEdged={align === 'start' && count === 1} />
        </Around>
      </motion.div>
    </div>
  );
}

function Level({
  name,
  over,
  onBack,
  isEdged = false,
  children,
}: Omit<TrailProps, 'align'> & { readonly isEdged?: boolean }) {
  const around = useContext(Around);
  if (around === null) throw new Error('A level lies in a Trail');
  const {
    layout: lies,
    level,
    front,
    count,
    isMeasured,
    showNewest,
    open,
    isPlaced,
  } = around;
  const isOpen = over !== undefined && over !== null && over !== false;
  const isDrawn = useDrawn();
  const [isLeaving, setIsLeaving] = useState(false);

  useLayoutEffect(() => {
    if (!isOpen) setIsLeaving(false);
    else if (!isLeaving) return open(level + 1);
  }, [isOpen, isLeaving, open, level]);

  const appears = useMotionValue(1);
  const isShown = useRef(false);
  useLayoutEffect(() => {
    showNewest();
    const isNew = isShown.current || isPlaced();
    isShown.current = true;
    if (!isNew) return;
    appears.jump(0);
    const going = animate(appears, 1, COMES);
    return () => going.stop();
  }, [name, showNewest, isPlaced, appears]);

  const away = Math.abs(level - front);
  const scaled = lies.places[level]?.scale;
  const scale = useSlide(scaled, isMeasured);
  const fade = useSlide(FADES[Math.min(away, FADES.length - 1)], isMeasured);
  const seen = lies.places[level]?.seen ?? 0;
  const isStrip = isMeasured && away > 0 && seen > 0 && seen <= NAMED_UNDER;

  return (
    <>
      <motion.div
        data-slot="trail-screen"
        data-level={level}
        data-front={(away === 0 && count > 1) || undefined}
        data-newest={(level === count - 1 && count > 1) || undefined}
        data-earlier={level < count - 1 || undefined}
        data-edged={isEdged || undefined}
        style={{ width: lies.width, scale }}
        className={SCREEN_CLASS}
      >
        <motion.div
          data-slot="trail-content"
          style={{ opacity: appears }}
          className={CONTENT_CLASS}
        >
          {children}
        </motion.div>
        <motion.div
          aria-hidden
          data-slot="trail-fade"
          style={{ opacity: fade }}
          className={FADE_CLASS}
        />
        <div
          aria-hidden
          data-slot="trail-strip"
          data-shown={isStrip || undefined}
          className={STRIP_CLASS}
        >
          <span
            className={STRIP_NAME_CLASS}
            style={{ width: seen / (scaled ?? 1) }}
          >
            <span className="truncate">{name}</span>
          </span>
        </div>
      </motion.div>
      {isOpen && (
        <Later
          around={around}
          level={level + 1}
          enters={isDrawn.current}
          isLeaving={isLeaving}
          onLeave={() => setIsLeaving(true)}
          onBack={onBack ?? nothing}
        >
          {over}
        </Later>
      )}
    </>
  );
}
