import { ArrowLeft, ArrowRight, ArrowUpDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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

// Motion: a quick ease-out fade for the card, a springy mark, and one
// spring, which never bounces, for the lists moving between places.
const EASE = [0.23, 1, 0.32, 1] as const;
const MARK = { type: 'spring', duration: 0.18, bounce: 0.15 } as const;
const SLIDE = { type: 'spring', visualDuration: 0.3, bounce: 0 } as const;
const FADE = { duration: 0.16, ease: EASE } as const;
const AT_ONCE = { duration: 0 } as const;
// A Wrong Way: the card shakes side to side, once.
const SHAKE = [0, -6, 5, -3, 2, 0].map((x) => `translateX(${x}px)`);
// Drawn only in the browser, after the page has hydrated.
const subscribe = () => () => {};
// Where a list sits by how far it is behind the open one: the open one
// in front; the one it came from moved left and a little smaller, still in
// sight behind it and dimmed; any before that gone. A list comes in from
// the right and leaves to the right. Every card in sight stays solid, so
// the one in front always covers the one behind: the one behind is dimmed
// by a veil, not made see-through.
const PLACES = [
  { x: '0%', scale: 1, opacity: 1 },
  { x: '-36%', scale: 0.88, opacity: 1 },
  { x: '-56%', scale: 0.78, opacity: 0 },
] as const;
const AHEAD = { x: '32%', scale: 0.96, opacity: 0 } as const;
// How dark the veil over a list behind is.
const VEIL = 0.6;

/**
 * Where letting go will take you: one card near the top of the screen,
 * clear of the thumbs, over the page dimmed and blurred, holding the open
 * list. The list it was opened from sits behind it to the left, smaller
 * and dimmed, with only the row that opened it bright: the way the walk
 * came. Opening a row moves the list you were in back to that place as the
 * row's own list slides in from the right; going back sends the open list
 * out to the right as the one behind comes forward. Each card is as tall
 * as its list. It fades in with a slight zoom from the top. Each time
 * `shakes` counts up, the cards shake once. Under reduced motion nothing
 * moves: the lists only change.
 */
export function Menu(props: {
  readonly columns: ReadonlyArray<Column<Choice>> | undefined;
  readonly shakes: number;
}) {
  const still = useReducedMotion() === true;
  const hydrated = useSyncExternalStore(
    subscribe,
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

  // In the browser's top layer while it shows, so nothing covers it.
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
  // Where each list's window of rows was, so it scrolls only near an end.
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
              style={{ top: `calc(env(safe-area-inset-top) + ${TOP}px)` }}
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
                        style={{ zIndex: index }}
                        initial={AHEAD}
                        animate={PLACES[Math.min(behind, 2)]!}
                        exit={AHEAD}
                        // A card coming or going fades fast, so it is
                        // never long see-through over another.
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
                          animate={{ opacity: behind > 0 ? VEIL : 0 }}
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
