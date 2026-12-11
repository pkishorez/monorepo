import { useRef, useState, type Ref } from 'react';
import { motion, usePresence } from 'motion/react';
import { Trash2Icon } from 'lucide-react';
import { useList } from './context.ts';
import {
  DRAWN,
  ENTER,
  ENTER_S,
  EXIT_S,
  GLIDE,
  STAGGER_MAX,
  STAGGER_S,
  TRAVEL,
  useTransition,
} from './motion.ts';

export type Arrival = 'first' | 'tab' | 'added' | 'moved';

export type Side = -1 | 1;

export function Row({
  id,
  arrival: arriving,
  side,
  order,
  ref,
}: {
  readonly id: string;
  readonly arrival: Arrival;
  readonly side: Side;
  readonly order: number;
  readonly ref?: Ref<HTMLLIElement>;
}) {
  const { items, toggle, remove } = useList();
  const [present, safeToRemove] = usePresence();
  const transition = useTransition();
  const [arrival] = useState(arriving);
  const [arrived, setArrived] = useState(false);
  const latest = useRef(present);
  latest.current = present;

  const live = items.get(id);
  const last = useRef(live);
  if (live) last.current = live;
  const item = live ?? last.current;
  if (!item) return null;

  const moving = !present && live !== undefined;
  const away: Side = item.done ? 1 : -1;
  const turn =
    arrived || (arrival !== 'first' && arrival !== 'tab')
      ? 0
      : Math.min(order, STAGGER_MAX) * STAGGER_S +
        (arrival === 'first' ? 0.1 : 0);

  const from =
    arrival === 'added'
      ? { opacity: 0, y: -8, filter: 'blur(2px)' }
      : arrival === 'first'
        ? { opacity: 0, y: 8, filter: 'blur(2px)' }
        : { opacity: 0, x: side * TRAVEL * 0.5, filter: 'blur(2px)' };

  return (
    <motion.li
      {...DRAWN}
      ref={ref}
      layout={present ? 'position' : false}
      initial={from}
      animate={
        present
          ? { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' }
          : moving
            ? {
                opacity: 0,
                x: away * TRAVEL,
                y: 0,
                scale: 1,
                filter: 'blur(0px)',
              }
            : { opacity: 0, x: 0, y: 0, scale: 0.96, filter: 'blur(0px)' }
      }
      transition={transition(
        present
          ? {
              default: { duration: ENTER_S, ease: ENTER, delay: turn },
              layout: GLIDE,
            }
          : { duration: EXIT_S, ease: ENTER },
      )}
      onAnimationComplete={(done) => {
        if (typeof done !== 'object' || !('opacity' in done)) return;
        if (latest.current) setArrived(true);
        else safeToRemove?.();
      }}
      className={present ? 'w-full' : 'z-10 w-full'}
    >
      <div className="pb-2">
        <div className="group flex items-center rounded-2xl bg-(--dn-raised) transition-[background-color] duration-150 hover:bg-(--dn-raised-hover)">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.done}
            onClick={() => toggle(id)}
            className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3.5 rounded-2xl py-3 pl-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dn-focus)"
          >
            <Tick done={item.done} />
            <span
              className={`relative min-w-0 text-[15px] leading-snug transition-colors duration-150 ${item.done ? 'text-(--dn-text-3)' : 'text-(--dn-text)'}`}
            >
              {item.text}
              <motion.span
                {...DRAWN}
                aria-hidden
                initial={false}
                animate={{ scaleX: item.done ? 1 : 0 }}
                transition={transition(
                  item.done
                    ? { duration: 0.18, ease: ENTER }
                    : { duration: 0.14, ease: ENTER },
                )}
                className={`absolute inset-x-0 top-1/2 h-px bg-current ${item.done ? 'origin-left' : 'origin-right'}`}
              />
            </span>
          </button>
          <button
            type="button"
            aria-label={`Delete “${item.text}”`}
            onClick={() => remove(id)}
            className="mr-1.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-(--dn-text-4) transition-[color,background-color] duration-150 group-hover:text-(--dn-text-3) hover:bg-(--dn-raised) hover:!text-(--dn-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dn-focus) active:scale-95"
          >
            <Trash2Icon className="size-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </motion.li>
  );
}

function Tick({ done }: { readonly done: boolean }) {
  const transition = useTransition();
  return (
    <span
      aria-hidden
      className={`grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-150 ${done ? 'border-(--dn-accent) bg-(--dn-accent)' : 'border-(--dn-control) group-hover:border-(--dn-text-4)'}`}
    >
      <svg viewBox="0 0 24 24" className="size-3.5 text-(--dn-accent-ink)">
        <motion.path
          {...DRAWN}
          d="M20 6 9 17l-5-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={transition(
            done
              ? {
                  pathLength: { duration: 0.18, ease: [0.23, 1, 0.32, 1] },
                  opacity: { duration: 0.05 },
                }
              : {
                  pathLength: { duration: 0.15, ease: [0.4, 0, 1, 1] },
                  opacity: { duration: 0.1, delay: 0.08 },
                },
          )}
        />
      </svg>
    </span>
  );
}
