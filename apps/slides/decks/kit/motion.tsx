import { Children, type CSSProperties, type ReactNode } from 'react';
import {
  motion,
  useReducedMotion,
  type MotionStyle,
  type Transition,
} from 'motion/react';
import { useSlide } from './context.ts';

/** Custom curves: strong ease-outs for anything arriving or leaving, ease-in-out for things already on screen. Never ease-in on an entrance. */
export const ease = {
  /** ease-out-quint: reveals, enters, exits. */
  out: [0.23, 1, 0.32, 1] as const,
  /** ease-out-expo: page-level arrivals; a fast start that reads as instant response to the key press. */
  expo: [0.16, 1, 0.3, 1] as const,
  /** ease-in-out-quart: something already on screen moving to a new place. */
  inOut: [0.77, 0, 0.175, 1] as const,
  /** iOS drawer curve. */
  drawer: [0.32, 0.72, 0, 1] as const,
};

/**
 * Durations in seconds. Exits run about 30% faster than enters; reveals stay short so a presenter's
 * press feels answered at once. Page-level motion and the World's flights are the only long ones.
 */
export const timing = {
  /** A step reveal arriving. */
  reveal: 0.36,
  /** A reveal going away (stepping back). */
  hide: 0.24,
  /** Things that play as a slide arrives (Enter, SplitText). */
  enter: 0.5,
  /** Gap between staggered items. */
  stagger: 0.045,
  /** A slide arriving. */
  page: 0.55,
  /** A slide leaving. */
  pageExit: 0.36,
  /** The World camera's smooth-damp time: most of a flight lands in about twice this. */
  flight: 0.6,
  /** A particle morph from one form to the next. */
  morph: 1.6,
};

export const spring = {
  morph: { type: 'spring', visualDuration: 0.55, bounce: 0 } as Transition,
  soft: { type: 'spring', visualDuration: 0.4, bounce: 0 } as Transition,
  pop: { type: 'spring', visualDuration: 0.36, bounce: 0.2 } as Transition,
};

export type Effect =
  | 'fade'
  | 'rise'
  | 'drop'
  | 'left'
  | 'right'
  | 'zoom'
  | 'blur'
  | 'pop';

const hiddenOf = (effect: Effect, distance: number, still = false) => {
  if (still) return { opacity: 0 };
  switch (effect) {
    case 'fade':
      return { opacity: 0 };
    case 'rise':
      return { opacity: 0, y: distance };
    case 'drop':
      return { opacity: 0, y: -distance };
    case 'left':
      return { opacity: 0, x: -distance };
    case 'right':
      return { opacity: 0, x: distance };
    case 'zoom':
      return { opacity: 0, scale: 0.96 };
    case 'blur':
      return { opacity: 0, filter: 'blur(10px)', y: distance / 3 };
    case 'pop':
      return { opacity: 0, scale: 0.9 };
  }
};

const shown = { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' };

interface Common {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly children?: ReactNode;
}

export function Morph({
  id,
  className,
  style,
  children,
  keepShape = false,
}: Common & {
  readonly id: string;
  /** Glide to the new place without stretching to the new box: for text whose two boxes differ in shape. */
  readonly keepShape?: boolean;
}) {
  return (
    <motion.div
      layoutId={id}
      layout={keepShape ? 'position' : true}
      className={className}
      style={style as MotionStyle}
      transition={spring.morph}
    >
      {children}
    </motion.div>
  );
}

export function Reveal({
  at = 1,
  until,
  effect = 'rise',
  distance = 24,
  delay = 0,
  className,
  style,
  children,
}: Common & {
  readonly at?: number;
  readonly until?: number;
  readonly effect?: Effect;
  readonly distance?: number;
  readonly delay?: number;
}) {
  const { step } = useSlide();
  const still = useReducedMotion() ?? false;
  const visible = step >= at && (until === undefined || step < until);
  return (
    <motion.div
      className={className}
      style={style as MotionStyle}
      initial={false}
      animate={visible ? shown : hiddenOf(effect, distance, still)}
      transition={
        !visible
          ? { duration: timing.hide, ease: ease.out }
          : effect === 'pop' && !still
            ? { ...spring.pop, delay }
            : { duration: timing.reveal, ease: ease.out, delay }
      }
    >
      {children}
    </motion.div>
  );
}

export function Enter({
  effect = 'rise',
  distance = 28,
  delay = 0,
  className,
  style,
  children,
}: Common & {
  readonly effect?: Effect;
  readonly distance?: number;
  readonly delay?: number;
}) {
  const still = useReducedMotion() ?? false;
  return (
    <motion.div
      className={className}
      style={style as MotionStyle}
      initial={hiddenOf(effect, distance, still)}
      animate={shown}
      transition={{ duration: timing.enter, ease: ease.out, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({
  at = 0,
  gap = timing.stagger,
  delay = 0.08,
  effect = 'rise',
  distance = 24,
  className,
  itemClassName,
  style,
  children,
}: Common & {
  readonly at?: number;
  readonly gap?: number;
  readonly delay?: number;
  readonly effect?: Effect;
  readonly distance?: number;
  readonly itemClassName?: string;
}) {
  const { step } = useSlide();
  const still = useReducedMotion() ?? false;
  const visible = step >= at;
  const hidden = hiddenOf(effect, distance, still);
  return (
    <div className={className} style={style}>
      {Children.toArray(children).map((child, index) => (
        <motion.div
          key={index}
          className={itemClassName}
          initial={hidden}
          animate={visible ? shown : hidden}
          transition={
            visible
              ? {
                  duration: timing.reveal,
                  ease: ease.out,
                  delay: delay + index * gap,
                }
              : { duration: timing.hide, ease: ease.out }
          }
        >
          {child}
        </motion.div>
      ))}
    </div>
  );
}

export function Steps({
  children,
}: {
  readonly children: (step: number) => ReactNode;
}) {
  return <>{children(useSlide().step)}</>;
}

const loop = (duration: number) => ({
  duration,
  repeat: Infinity,
  repeatType: 'mirror' as const,
  ease: 'easeInOut' as const,
});

export function Float({
  distance = 18,
  duration = 4,
  className,
  style,
  children,
}: Common & { readonly distance?: number; readonly duration?: number }) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style as MotionStyle}
      animate={still ? {} : { y: [-distance / 2, distance / 2] }}
      transition={loop(duration)}
    >
      {children}
    </motion.div>
  );
}

export function Pulse({
  scale = 1.06,
  duration = 2.4,
  className,
  style,
  children,
}: Common & { readonly scale?: number; readonly duration?: number }) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style as MotionStyle}
      animate={still ? {} : { scale: [1, scale] }}
      transition={loop(duration)}
    >
      {children}
    </motion.div>
  );
}

export function Spin({
  duration = 20,
  reverse = false,
  className,
  style,
  children,
}: Common & { readonly duration?: number; readonly reverse?: boolean }) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style as MotionStyle}
      animate={still ? {} : { rotate: reverse ? -360 : 360 }}
      transition={{ duration, repeat: Infinity, ease: 'linear' }}
    >
      {children}
    </motion.div>
  );
}

export function Drift({
  x = 40,
  y = 24,
  duration = 9,
  className,
  style,
  children,
}: Common & {
  readonly x?: number;
  readonly y?: number;
  readonly duration?: number;
}) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style as MotionStyle}
      animate={still ? {} : { x: [-x, x, -x * 0.4], y: [y, -y, y * 0.6] }}
      transition={{
        duration,
        repeat: Infinity,
        repeatType: 'mirror',
        ease: 'easeInOut',
      }}
    >
      {children}
    </motion.div>
  );
}

export function Marquee({
  duration = 30,
  className,
  style,
  children,
}: Common & { readonly duration?: number }) {
  const still = useReducedMotion();
  return (
    <div className={className} style={{ overflow: 'hidden', ...style }}>
      <motion.div
        style={{ display: 'flex', width: 'max-content' }}
        animate={still ? {} : { x: ['0%', '-50%'] }}
        transition={{ duration, repeat: Infinity, ease: 'linear' }}
      >
        <div style={{ display: 'flex' }}>{children}</div>
        <div style={{ display: 'flex' }} aria-hidden>
          {children}
        </div>
      </motion.div>
    </div>
  );
}
