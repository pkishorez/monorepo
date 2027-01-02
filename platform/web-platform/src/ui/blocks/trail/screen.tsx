import { useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { IsCovered, WithinScreen } from '../../components/shared/index.ts';
import { HeldStill } from '../settle/index.ts';
import { StackScreen } from '../stack/index.ts';
import { Around, type Surroundings } from './around.ts';
import { COMES, useSlide } from './slide.ts';
import {
  CONTENT_CLASS,
  FADE_CLASS,
  SCREEN_CLASS,
  STRIP_CLASS,
  STRIP_NAME_CLASS,
} from './styles.ts';

const NAMED_UNDER = 56;
const FADES = [0, 0.3, 0.5, 0.65];

export type TrailScreenProps = {
  /** What it is called, written along it while it is a narrow strip: `Shelves`. */
  readonly name: string;
  /** The screen, such as a `Page`. */
  readonly children: ReactNode;
};

/** One screen of a Trail, which stays drawn under what is opened from it. */
export function TrailScreen(props: TrailScreenProps) {
  const around = useContext(Around);
  return around === null ? (
    <StackScreen>{props.children}</StackScreen>
  ) : (
    <Lying {...props} around={around} />
  );
}

function Lying({
  name,
  around,
  children,
}: TrailScreenProps & { readonly around: Surroundings }) {
  const {
    layout: lies,
    level,
    front,
    count,
    isMeasured,
    isEdged,
    showNewest,
    isPlaced,
  } = around;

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
  const scale = useSlide(scaled, isMeasured, 1);
  const fade = useSlide(FADES[Math.min(away, FADES.length - 1)], isMeasured);
  const seen = lies.places[level]?.seen ?? 0;
  const isStrip = isMeasured && away > 0 && seen > 0 && seen <= NAMED_UNDER;

  return (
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
        <WithinScreen>
          <IsCovered value={level < count - 1}>
            <HeldStill when={away > 0}>{children}</HeldStill>
          </IsCovered>
        </WithinScreen>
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
  );
}
