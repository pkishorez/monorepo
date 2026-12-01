import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, type Transition } from 'motion/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { CRUMB_CLASS, TRAIL_CLASS } from './styles.ts';

/** One list in the trail: its id, and its name. */
export type Crumb = { readonly id: string; readonly label: string };

// How the start of a trail too long for the card fades out.
const FADE = 'linear-gradient(to right, transparent, black 1.5rem)';

/**
 * The lists opened, from the first to the open one, across the top of
 * the picker. It starts at the left; once it is longer than the card it
 * keeps its right end in sight and its start slides out past the left
 * edge, faded. A list opened comes in at the right end as the others
 * slide aside, and one gone back from leaves the same way.
 */
export function Trail(props: {
  readonly crumbs: ReadonlyArray<Crumb>;
  readonly move: Transition;
}) {
  const inner = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  // Measured as the trail changes, and again once a crumb has left.
  const measure = () => {
    const element = inner.current;
    const first = element?.firstElementChild;
    if (!element || !first) return;
    // A row kept to its right end spills off its left, where `scrollWidth`
    // does not count it: so the first crumb's place is what tells.
    setLong(
      first.getBoundingClientRect().left <
        element.getBoundingClientRect().left - 1,
    );
  };
  useLayoutEffect(measure, [props.crumbs]);
  const last = props.crumbs.length - 1;
  return (
    <div className={TRAIL_CLASS}>
      <div
        ref={inner}
        className="flex min-w-0 items-center justify-end gap-1 overflow-hidden"
        style={long ? { maskImage: FADE, WebkitMaskImage: FADE } : undefined}
      >
        <AnimatePresence
          initial={false}
          mode="popLayout"
          onExitComplete={measure}
        >
          {props.crumbs.map((crumb, index) => (
            <motion.span
              key={crumb.id}
              layout="position"
              data-open={index === last ? '' : undefined}
              className={CRUMB_CLASS}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={props.move}
            >
              {index > 0 && <ChevronRight aria-hidden="true" />}
              {crumb.label}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
