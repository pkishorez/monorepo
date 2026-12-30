import {
  AnimatePresence,
  LayoutGroup,
  motion,
  PresenceContext,
} from 'motion/react';
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode, Ref } from 'react';
import {
  DURATIONS,
  EASINGS,
  SPRING,
  useReduceMotion,
} from '../../foundations/index.ts';
import { useAnswering } from './use-answering.ts';

const OUT = EASINGS.find(({ name }) => name === 'out')!.curve;

const FADES = {
  duration: DURATIONS.find(({ title }) => title === 'Press')!.ms / 1000,
  ease: OUT,
} as const;

const COMES = { ...SPRING, opacity: FADES } as const;

const AT_ONCE = { type: false } as const;

const FALL = -4;

const Held = createContext(false);

/** Keeps every `Settle` inside from moving, as a `Trail` does for a screen behind another. */
export function HeldStill({
  when,
  children,
}: {
  readonly when: boolean;
  readonly children: ReactNode;
}) {
  return <Held value={when}>{children}</Held>;
}

function Settled({
  ref,
  as,
  isAnswering,
  places,
  children,
}: {
  readonly ref?: Ref<HTMLElement>;
  readonly as: 'div' | 'li';
  readonly isAnswering: boolean;
  readonly places: string;
  readonly children: ReactNode;
}) {
  const isReduced = useReduceMotion();
  const isStill = useContext(Held) || isReduced;
  const Element = as === 'li' ? motion.li : motion.div;
  return (
    <Element
      ref={ref as Ref<HTMLLIElement & HTMLDivElement>}
      layout={isStill ? false : 'position'}
      layoutDependency={places}
      className="w-full"
      initial={isAnswering && { opacity: 0, y: isStill ? 0 : FALL }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: isAnswering ? FADES : AT_ONCE }}
      transition={isAnswering ? COMES : AT_ONCE}
    >
      <PresenceContext value={null}>{children}</PresenceContext>
    </Element>
  );
}

/**
 * Things in a column that come, go and change places in view.
 *
 * Each child needs a `key` of its own. A new one falls into place, one
 * taken out fades, and the others slide to where they now belong. It moves
 * only in answer to a press, and never on a `Trail`'s screen behind another.
 *
 * Put what may change its height above, such as a `List` that `settles`, in
 * one `Settle` with what lies under it, so all of it moves as one.
 */
export function Settle({
  as = 'div',
  children,
}: {
  /** What each child is wrapped in: `li` inside a `ul`. */
  readonly as?: 'div' | 'li';
  readonly children: ReactNode;
}) {
  const isHeld = useContext(Held);
  const isAnswering = useAnswering() && !isHeld;
  const settled = useMemo(
    () =>
      Children.toArray(children).map((child, at) => ({
        child,
        key: String(isValidElement(child) ? child.key : at),
      })),
    [children],
  );
  const places = settled.map(({ key }) => key).join();
  return (
    <LayoutGroup>
      <AnimatePresence initial={false} mode="popLayout">
        {settled.map(({ child, key }) => (
          <Settled key={key} as={as} isAnswering={isAnswering} places={places}>
            {child}
          </Settled>
        ))}
      </AnimatePresence>
    </LayoutGroup>
  );
}

/** The surface behind things that settle: it grows and shrinks with them. */
export function SettlingGround({
  rows,
  className,
}: {
  /** How many things settle on it. */
  readonly rows: number;
  readonly className: string;
}) {
  const isReduced = useReduceMotion();
  const isHeld = useContext(Held);
  const isStill = isHeld || isReduced;
  const isAnswering = useAnswering() && !isHeld;
  const ground = useRef<HTMLDivElement>(null);
  const [borderRadius, setBorderRadius] = useState<number>();
  useLayoutEffect(() => {
    if (ground.current === null) return;
    const corner = getComputedStyle(ground.current).borderTopLeftRadius;
    setBorderRadius(Number.parseFloat(corner) || 0);
  }, []);
  return (
    <motion.div
      ref={ground}
      aria-hidden
      layout={!isStill}
      layoutDependency={rows}
      transition={isAnswering ? SPRING : AT_ONCE}
      className={className}
      style={borderRadius === undefined ? {} : { borderRadius }}
    />
  );
}
