import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { motion } from 'motion/react';
import {
  Besides,
  useBesides,
  useLarge,
} from '../../components/shared/index.ts';
import { cn } from '../../foundations/index.ts';
import { Stack, StackBack, useStackOpen } from '../stack/index.ts';
import { Around } from './around.ts';
import { useCount, useFront } from './front.ts';
import { layout, type Align } from './layout.ts';
import { useSlide } from './slide.ts';
import { OUTERMOST_CLASS, SCREENS_CLASS, TRAIL_CLASS } from './styles.ts';

const never = () => false;

export type TrailProps = {
  /**
   * Where the screens lie while there is room to spare.
   *
   * `start` lays them from the left. `center` keeps them all around the centre.
   * It goes on the outermost Trail, and changes nothing on a phone.
   */
  readonly align?: Align;
  /** A `TrailScreen`, then a `TrailNext` when more can be opened from it. */
  readonly children: ReactNode;
};

/**
 * Screens opened one from another, each a move of the cursor away.
 *
 * From `md` the newest is the largest, and each one before it is a step smaller
 * and lies under it. The cursor resting on one slides the later ones aside, and
 * a right-click on one closes them. On a phone it is a `Stack`, where a swipe
 * right closes the newest, and a swipe left brings back one that was kept. Esc
 * closes at every width. It needs a `GestureProvider`.
 */
export function Trail({ align = 'start', children }: TrailProps) {
  const isInside = useContext(Around) !== null;
  const { element, ref } = useBesides();
  if (!useLarge()) return <Stack>{children}</Stack>;
  return isInside ? (
    <div ref={ref} data-slot="trail" className={TRAIL_CLASS}>
      <Besides element={element}>{children}</Besides>
    </div>
  ) : (
    <Outermost align={align}>{children}</Outermost>
  );
}

/** The button at the start of an opened screen's header: back on a phone, a cross from `md`. */
export const TrailBack = StackBack;

/**
 * Whether the screen this is in is open.
 *
 * It is false once that screen, or one it was opened from, is closed and kept,
 * so a video in it can pause. A screen that another one covers is still open.
 */
export const useTrailOpen = useStackOpen;

function Outermost({
  align,
  children,
}: {
  readonly align: Align;
  readonly children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { element, ref } = useBesides();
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
      isEdged: align === 'start' && count === 1,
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
        ref={ref}
        data-slot="trail-screens"
        style={{ x: left }}
        className={SCREENS_CLASS}
      >
        <Around value={inside}>
          <Besides element={element}>{children}</Besides>
        </Around>
      </motion.div>
    </div>
  );
}
