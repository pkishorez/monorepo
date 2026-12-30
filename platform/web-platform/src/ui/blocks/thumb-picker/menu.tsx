import { useReduceMotion } from '../../foundations/index.ts';
import { ArrowLeft, ArrowRight, ArrowUpDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import type { Choice } from './choice.ts';
import { rowsFor, TOP, windowFrom } from './geometry.ts';
import { List } from './list.tsx';
import {
  CARD_CLASS,
  DIM_CLASS,
  LAYER_CLASS,
  LEGEND_CLASS,
  LEGEND_PILL_CLASS,
  PLACE_CLASS,
  VEIL_CLASS,
} from './styles.ts';
import type { Column } from './tree-walk/index.ts';

const EASE = [0.23, 1, 0.32, 1] as const;
const MARK = { type: 'spring', duration: 0.18, bounce: 0.15 } as const;
const SLIDE = { type: 'spring', visualDuration: 0.3, bounce: 0 } as const;
const FADE = { duration: 0.16, ease: EASE } as const;
const AT_ONCE = { duration: 0 } as const;
const SHAKE = [0, -6, 5, -3, 2, 0].map((x) => `translateX(${x}px)`);
const subscribeToNothing = () => () => {};
const PLACES = [
  { x: '0%', scale: 1, opacity: 1 },
  { x: '-36%', scale: 0.88, opacity: 1 },
  { x: '-56%', scale: 0.78, opacity: 0 },
] as const;
const AHEAD = { x: '32%', scale: 0.96, opacity: 0 } as const;
const VEIL_OPACITY = 0.6;

export function Menu(props: {
  readonly columns: ReadonlyArray<Column<Choice>> | undefined;
  readonly shakes: number;
}) {
  const still = useReduceMotion();
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const layer = useRef<HTMLDivElement>(null);
  const shaking = useRef<HTMLDivElement>(null);
  const open = props.columns !== undefined;
  const opened = useRef(open);
  opened.current = open;
  const columns = props.columns ?? [];
  const depth = columns.length;

  useLayoutEffect(() => {
    const element = layer.current;
    if (!open || !element?.showPopover) return;
    if (element.matches(':popover-open')) element.hidePopover();
    element.showPopover();
  }, [open]);
  useEffect(() => {
    if (props.shakes === 0 || still) return;
    shaking.current?.animate(
      { transform: SHAKE },
      { duration: 320, easing: 'ease-out' },
    );
  }, [props.shakes, still]);
  const windows = useRef(new Map<string, number>());
  if (!open) windows.current.clear();

  if (!hydrated) return null;
  const most = rowsFor(window.innerHeight);
  const lists = columns.map((column) => {
    const shown = Math.min(column.choices.length, most);
    const from = windowFrom(
      column.choices.length,
      shown,
      column.marked,
      windows.current.get(column.id),
    );
    windows.current.set(column.id, from);
    return { column, shown, from };
  });
  const slide = still ? AT_ONCE : SLIDE;

  return createPortal(
    <div
      ref={layer}
      popover="manual"
      aria-hidden={!open || undefined}
      className={LAYER_CLASS}
    >
      <AnimatePresence
        onExitComplete={() => {
          if (!opened.current) layer.current?.hidePopover?.();
        }}
      >
        {open && (
          <motion.div
            key="dim"
            className={DIM_CLASS}
            initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            animate={{ opacity: 1, backdropFilter: 'blur(6px)' }}
            exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            transition={still ? AT_ONCE : FADE}
          />
        )}
        {open && depth > 0 && (
          <motion.div
            key="menu"
            aria-live="polite"
            className="absolute inset-0 origin-top"
            initial={{ opacity: 0, scale: still ? 1 : 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: still ? 1 : 0.97 }}
            transition={still ? AT_ONCE : FADE}
          >
            <div
              className={PLACE_CLASS}
              style={{
                top: `calc(var(--safe-top) + ${TOP}px)`,
              }}
            >
              <div ref={shaking} className="relative">
                <AnimatePresence initial={false}>
                  {lists.map(({ column, shown, from }, index) => {
                    const behind = depth - 1 - index;
                    return (
                      <motion.div
                        key={`list:${column.id}`}
                        aria-hidden={behind > 0 || undefined}
                        className={CARD_CLASS}
                        initial={AHEAD}
                        animate={PLACES[Math.min(behind, 2)]!}
                        exit={AHEAD}
                        transition={{
                          ...slide,
                          opacity: still ? AT_ONCE : FADE,
                        }}
                      >
                        <List
                          choices={column.choices}
                          marked={column.marked}
                          here={column.here}
                          shown={shown}
                          from={from}
                          move={still ? AT_ONCE : MARK}
                          active={behind === 0}
                        />
                        <motion.div
                          aria-hidden="true"
                          className={VEIL_CLASS}
                          initial={false}
                          animate={{ opacity: behind > 0 ? VEIL_OPACITY : 0 }}
                          transition={still ? AT_ONCE : FADE}
                        />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
            <div className={LEGEND_CLASS}>
              <div className={LEGEND_PILL_CLASS}>
                <span className="flex items-center gap-1">
                  <ArrowUpDown /> Move
                </span>
                <span className="flex items-center gap-1">
                  <ArrowRight /> Open
                </span>
                <span className="flex items-center gap-1">
                  <ArrowLeft /> Back
                </span>
                <span>Lift to go</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
