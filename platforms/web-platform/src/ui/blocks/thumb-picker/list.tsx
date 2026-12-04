import { ChevronRight } from 'lucide-react';
import { motion, type Transition } from 'motion/react';
import { cn } from '../../foundations/index.ts';
import type { Choice } from './choice.ts';
import { ROW } from './geometry.ts';
import { HERE_CLASS, MARK_CLASS, ROW_CLASS, WINDOW_CLASS } from './styles.ts';
import { opens } from './tree-walk/index.ts';

// How far, in px, a list fades out at an end with more rows past it.
const FADE = 28;

const maskOf = (above: boolean, below: boolean) => {
  if (!above && !below) return undefined;
  const top = above ? `transparent, black ${FADE}px` : 'black';
  const bottom = below ? `black calc(100% - ${FADE}px), transparent` : 'black';
  return `linear-gradient(to bottom, ${top}, ${bottom})`;
};

/**
 * The rows of one list, in a window `shown` rows tall that moves to keep
 * the marked row in sight, faded at an end that hides more. The marked
 * row is under one wash that springs from row to row; a dot is beside
 * where the swipe began, and a chevron on each choice with choices
 * inside it, nudged toward them while marked. A list behind the open one
 * mutes all but its marked row: the way the walk went.
 */
export function List(props: {
  readonly choices: ReadonlyArray<Choice>;
  readonly marked: number;
  readonly here: number | undefined;
  readonly shown: number;
  readonly from: number;
  readonly move: Transition;
  /** `false` on a list behind the open one: only its marked row stays bright. */
  readonly active: boolean;
}) {
  const mask = maskOf(
    props.from > 0,
    props.from + props.shown < props.choices.length,
  );
  return (
    <div
      className={WINDOW_CLASS}
      style={{
        height: props.shown * ROW,
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    >
      <motion.ul
        initial={false}
        animate={{ y: -props.from * ROW }}
        transition={props.move}
        className="relative"
      >
        <motion.li
          aria-hidden="true"
          initial={false}
          animate={{ y: props.marked * ROW }}
          transition={props.move}
          data-behind={props.active ? undefined : ''}
          className={MARK_CLASS}
        />
        {props.choices.map((choice, index) => {
          const marked = index === props.marked;
          return (
            <li
              key={choice.id}
              aria-current={(marked && props.active) || undefined}
              className={cn(
                ROW_CLASS,
                'transition-colors duration-150',
                !props.active && !marked && 'text-muted-foreground',
              )}
            >
              {choice.icon && (
                <choice.icon
                  className={cn(
                    'transition-colors duration-150',
                    !marked && 'text-muted-foreground',
                  )}
                />
              )}
              <span
                className={cn(
                  'relative min-w-0 flex-1 truncate',
                  marked && 'font-medium',
                )}
              >
                {choice.label}
              </span>
              {index === props.here && (
                <span aria-label="Where you are" className={HERE_CLASS} />
              )}
              {opens(choice) && (
                <ChevronRight
                  aria-label="Has more inside"
                  className={cn(
                    '-mr-1 text-muted-foreground transition-[translate,color] duration-150 ease-out',
                    marked && 'translate-x-0.5 text-foreground',
                  )}
                />
              )}
            </li>
          );
        })}
      </motion.ul>
    </div>
  );
}
