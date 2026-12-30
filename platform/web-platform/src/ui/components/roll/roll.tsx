import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { EASINGS, cn } from '../../foundations/index.ts';

const OUT = EASINGS[0].curve;

const FAR = '70%';

const ROOT_CLASS =
  'inline-grid min-w-0 overflow-clip [overflow-clip-margin:0.25em] *:[grid-area:1/1]';

const ROOM_CLASS =
  'invisible h-0 overflow-hidden whitespace-nowrap before:content-[attr(data-says)]';

export type RollProps = {
  /** What it says now: a change rolls the old up and out, and the new one in after it. */
  readonly says: string;
  /** Everything it may say, so it is as wide as the widest from the start and nothing around it moves. */
  readonly room?: ReadonlyArray<string>;
  /** What to draw for `says`, such as an icon, instead of the words themselves. */
  readonly children?: ReactNode;
  /** Added last, so it wins over its own classes. */
  readonly className?: string;
};

/**
 * Words, or an icon, that roll up into the next when they change.
 *
 * A `Button` does this for its label by itself. It is for the few other
 * places whose words change under the reader, never for a number that
 * counts.
 */
export function Roll({ says, room, children, className }: RollProps) {
  const isStill = useReducedMotion() === true;
  const from = { opacity: 0, ...(isStill ? {} : { y: FAR }) };
  const to = { opacity: 0, ...(isStill ? {} : { y: `-${FAR}` }) };
  return (
    <span className={cn(ROOT_CLASS, className)}>
      {room?.map((words) => (
        <span
          key={words}
          aria-hidden="true"
          data-says={words}
          className={ROOM_CLASS}
        />
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={says}
          className="min-w-0"
          initial={from}
          animate={{ opacity: 1, y: 0 }}
          exit={{ ...to, transition: { duration: 0.2, ease: OUT } }}
          transition={{ duration: 0.32, ease: OUT }}
        >
          {children ?? says}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
