import { ArrowLeft, ArrowRight, ArrowUpDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import type { Choice } from './choice.ts';
import { ROW, rowsFor, TOP, windowFrom } from './geometry.ts';
import { List } from './list.tsx';
import {
  CARD_CLASS,
  DIM_CLASS,
  LAYER_CLASS,
  LEGEND_CLASS,
  LEGEND_PILL_CLASS,
  PAGE_CLASS,
  PAGER_CLASS,
  PLACE_CLASS,
} from './styles.ts';
import { Trail, type Crumb } from './trail.tsx';
import type { Column } from './tree-walk/index.ts';

// The old Thumb Picker's motion, kept as it was on purpose, apart from the
// foundations' curves and durations: a quick ease-out fade, a springy mark
// and a soft slide. The card's height follows its list on the same slide.
const EASE = [0.23, 1, 0.32, 1] as const;
const MARK = { type: 'spring', duration: 0.18, bounce: 0.15 } as const;
const SLIDE = { type: 'spring', duration: 0.28, bounce: 0.1 } as const;
const FADE = { duration: 0.16, ease: EASE } as const;
const AT_ONCE = { duration: 0 } as const;
// A Wrong Way: the card shakes side to side, once.
const SHAKE = [0, -6, 5, -3, 2, 0].map((x) => `translateX(${x}px)`);
// Drawn only in the browser, after the page has hydrated.
const subscribe = () => () => {};

/** Which way the pager last moved: 1 into a list, -1 back out of one. */
type Way = 1 | -1;

// A list slides a short way and fades: in from the side the walk goes to,
// out to the side it came from.
const PAGE = {
  enter: (way: Way) => ({ x: way * 56, scale: 0.96, opacity: 0 }),
  centre: { x: 0, scale: 1, opacity: 1 },
  exit: (way: Way) => ({ x: way * -56, scale: 0.96, opacity: 0 }),
};

/**
 * Where letting go will take you: one card near the top of the screen,
 * clear of the thumbs, over the page dimmed and blurred. Across its top
 * is the trail of lists opened, `title` first; under it the open list.
 * Opening a row, the list slides out to the left as the row's own list
 * slides in from the right, and the row's name joins the end of the
 * trail; going back, the list slides out to the right as the one it was
 * opened from comes back from the left, each a short slide and a fade.
 * The card grows or shrinks to the list it shows. It fades in with a
 * slight zoom from the top. Each time `shakes` counts up, the card shakes
 * once. Under reduced motion nothing moves: the lists only change.
 */
export function Menu(props: {
  readonly columns: ReadonlyArray<Column<Choice>> | undefined;
  readonly title: string;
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

  // Which way the walk last went, worked out as the depth changes.
  const [seen, setSeen] = useState<{ depth: number; way: Way }>({
    depth,
    way: 1,
  });
  if (depth !== seen.depth && depth > 0) {
    setSeen({ depth, way: depth > seen.depth ? 1 : -1 });
  }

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
  const column = columns[depth - 1];
  const shown = column
    ? Math.min(column.choices.length, rowsFor(window.innerHeight))
    : 0;
  const crumbs: ReadonlyArray<Crumb> = [
    { id: '', label: props.title },
    ...columns.slice(0, -1).map((list, index) => ({
      id: columns[index + 1]!.id,
      label: list.choices[list.marked]?.label ?? '',
    })),
  ];
  const slide = still ? AT_ONCE : SLIDE;
  const from = column
    ? windowFrom(
        column.choices.length,
        shown,
        column.marked,
        windows.current.get(column.id),
      )
    : 0;
  if (column) windows.current.set(column.id, from);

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
        {open && column && (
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
              <div ref={shaking} className={CARD_CLASS}>
                <Trail crumbs={crumbs} move={slide} />
                <motion.div
                  className={PAGER_CLASS}
                  initial={false}
                  animate={{ height: shown * ROW }}
                  transition={slide}
                >
                  <AnimatePresence initial={false} custom={seen.way}>
                    <motion.div
                      key={`list:${column.id}`}
                      className={PAGE_CLASS}
                      custom={seen.way}
                      variants={PAGE}
                      initial="enter"
                      animate="centre"
                      exit="exit"
                      transition={slide}
                    >
                      <List
                        choices={column.choices}
                        marked={column.marked}
                        here={column.here}
                        shown={shown}
                        from={from}
                        move={still ? AT_ONCE : MARK}
                      />
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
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
