import { LayoutGroup, motion } from 'motion/react';
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { KeyboardEventHandler, ReactNode } from 'react';
import {
  DURATIONS,
  EASINGS,
  SPRING,
  useReduceMotion,
} from '../../foundations/index.ts';

const MOVES = {
  ...SPRING,
  opacity: {
    duration: DURATIONS.find(({ title }) => title === 'Press')!.ms / 1000,
    ease: EASINGS.find(({ name }) => name === 'out')!.curve,
  },
} as const;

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

const keyed = (children: ReactNode) =>
  Children.toArray(children).map((child, at) => ({
    child,
    key: String(isValidElement(child) ? child.key : at),
  }));

const placesOf = (children: ReactNode) =>
  keyed(children)
    .map(({ key }) => key)
    .join();

/**
 * Things in a column that come, go and change places in view.
 *
 * Each child needs a `key` of its own. A new one fades into place, one taken
 * out goes at once, and the others slide to where they now belong, whatever
 * changed them. What is there as it is first drawn is simply there: give it
 * another `key` when what it waited for has loaded. On a `Trail`'s screen
 * behind another nothing moves.
 */
export function Settle({
  as = 'div',
  children,
}: {
  /** What each child is wrapped in: `li` inside a `ul`. */
  readonly as?: 'div' | 'li';
  readonly children: ReactNode;
}) {
  const isReduced = useReduceMotion();
  const isHeld = useContext(Held);
  const isDrawn = useRef(false);
  useEffect(() => {
    isDrawn.current = true;
  }, []);
  const Element = as === 'li' ? motion.li : motion.div;
  const places = placesOf(children);
  return (
    <LayoutGroup>
      {keyed(children).map(({ child, key }) => (
        <Element
          key={key}
          layout={isHeld || isReduced ? false : 'position'}
          layoutDependency={places}
          className="w-full"
          initial={
            isDrawn.current &&
            !isHeld && { opacity: 0, y: isReduced ? 0 : FALL }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={MOVES}
        >
          {child}
        </Element>
      ))}
    </LayoutGroup>
  );
}

/** A `ul` on a surface that grows and shrinks with what settles in it, and never shows a row past its edge. */
export function SettlingCard({
  children,
  ...props
}: {
  readonly 'aria-label'?: string | undefined;
  readonly 'data-list-card'?: true;
  readonly 'data-list-navigable'?: true | undefined;
  readonly onKeyDown?: KeyboardEventHandler<HTMLUListElement> | undefined;
  readonly className: string;
  readonly children: ReactNode;
}) {
  const isReduced = useReduceMotion();
  const isHeld = useContext(Held);
  const card = useRef<HTMLUListElement>(null);
  const [borderRadius, setBorderRadius] = useState<number>();
  useLayoutEffect(() => {
    if (card.current === null) return;
    const corner = getComputedStyle(card.current).borderTopLeftRadius;
    setBorderRadius(Number.parseFloat(corner) || 0);
  }, []);
  return (
    <LayoutGroup>
      <motion.ul
        {...props}
        ref={card}
        layout={!isHeld && !isReduced}
        layoutDependency={placesOf(children)}
        transition={SPRING}
        style={borderRadius === undefined ? {} : { borderRadius }}
      >
        <Settle as="li">{children}</Settle>
      </motion.ul>
    </LayoutGroup>
  );
}
