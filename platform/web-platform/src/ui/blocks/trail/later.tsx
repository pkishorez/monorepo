import {
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import {
  IsOpen,
  Opened,
  useEscape,
  useFocusInside,
} from '../../components/shared/index.ts';
import { SPRING, isMotionReduced } from '../../foundations/index.ts';
import { Around, type Surroundings } from './around.ts';
import { COMES, LEAVES, useDrawn } from './slide.ts';
import { LATER_CLASS } from './styles.ts';

const COMES_FROM = 16;
const LEAVES_TO = 8;

export function Later({
  around,
  level,
  isOpen,
  enters,
  isLeaving,
  onLeave,
  onBack,
  children,
}: {
  readonly around: Surroundings;
  readonly level: number;
  readonly isOpen: boolean;
  readonly enters: boolean;
  readonly isLeaving: boolean;
  readonly onLeave: () => void;
  readonly onBack: () => void;
  readonly children: ReactNode;
}) {
  const { layout: lies, leaves, isMeasured, left: before, target } = around;
  const isAroundOpen = useContext(IsOpen);
  const screen = useRef<HTMLDivElement>(null);
  const isDrawn = useDrawn();
  const hasCome = useRef(false);
  const comesFrom = useRef(enters ? COMES_FROM : 0);
  const opacity = useMotionValue(enters ? 0 : 1);
  const place = lies.places[level]?.left;
  const last = useRef(place ?? 0);
  if (place !== undefined) last.current = place;
  const left = useMotionValue(place ?? 0);
  const x = useTransform(() => left.get() - before.get());
  const leavingX = useMotionValue(0);
  useEscape(screen, onBack);
  useFocusInside(screen, isOpen);

  useLayoutEffect(() => {
    if (isOpen) return;
    hasCome.current = false;
    comesFrom.current = COMES_FROM;
    opacity.jump(0);
  }, [isOpen, opacity]);

  useLayoutEffect(() => {
    if (!isOpen || !isMeasured || place === undefined) return;
    if (!isDrawn.current || !hasCome.current) {
      hasCome.current = true;
      animate(opacity, 1, COMES);
      left.jump(
        isMotionReduced()
          ? place
          : before.get() + place - target + comesFrom.current,
      );
    }
    if (isMotionReduced()) {
      left.jump(place);
      return;
    }
    const going = animate(left, place, SPRING);
    return () => going.stop();
  }, [left, before, target, opacity, place, isOpen, isMeasured, isDrawn]);

  const leave = () => {
    if (isLeaving || !isOpen) return;
    leavingX.jump(x.get());
    onLeave();
    if (!isMotionReduced()) animate(leavingX, x.get() + LEAVES_TO, LEAVES);
    animate(opacity, 0, { ...LEAVES, onComplete: onBack });
  };

  useLayoutEffect(() => {
    const all = leaves.current;
    all.set(level, leave);
    return () => {
      all.delete(level);
    };
  });

  const isPlaced = useCallback(() => isDrawn.current, [isDrawn]);
  const inside = useMemo(
    () => ({ ...around, level, left, target: last.current, isPlaced }),
    [around, level, left, isPlaced],
  );

  return (
    <motion.div
      ref={screen}
      data-slot="stack-over"
      inert={!isOpen}
      tabIndex={-1}
      style={{
        x: isLeaving ? leavingX : x,
        width: lies.width,
        opacity,
        visibility: isOpen ? 'inherit' : 'hidden',
      }}
      className={LATER_CLASS}
    >
      <Around value={inside}>
        <IsOpen value={isAroundOpen && isOpen}>
          <Opened value={{ back: leave, closes: true }}>{children}</Opened>
        </IsOpen>
      </Around>
    </motion.div>
  );
}
