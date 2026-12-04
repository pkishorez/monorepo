import { GestureProvider, GestureZone, useSidebar } from '@kestack/use-gesture';
import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import type { MotionStyle } from 'motion/react';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  DRAWER_CLASS,
  DRAWER_SHARE,
  ENTRY_BADGE_CLASS,
  ENTRY_CLASS,
  ENTRY_MARK_CLASS,
  FRAME_CLASS,
  MARK_SPRING,
  PAGE_AREA_CLASS,
  PAGE_DIM_CLASS,
  PAGE_INNER_CLASS,
  PAGE_RADIUS,
  PAGE_SCALE,
  PANEL_CLASS,
  RAIL_CLASS,
  RAIL_SPACER_CLASS,
  SIDE_BY_SIDE,
  SWAP_IN,
  SWAP_OUT,
  SWAP_SHIFT,
} from './styles.ts';

/*
 * An app's whole screen, as Discord draws one: a rail of entries, the
 * current entry's nested panel beside it, and the page.
 *
 * From `md` the three stand in a row. Below it the page fills the screen,
 * and the rail with the panel is a drawer under it: a swipe right from
 * anywhere, or the page's sidebar button, moves the page aside to show
 * them, as wide as the screen; a swipe left, Esc, or following a link in the
 * panel moves it back. Tapping another entry in the rail keeps the drawer
 * open, as its panel swaps in. Pressing a link or a button in the panel
 * shuts it.
 *
 * The app says which entry is current, from its route. Every entry has a
 * nested panel, drawn only while it is the current one, so nothing in an
 * entry's panel loads until the app goes there. The page is whatever the
 * route names; the shell never reads the route or decides a page itself.
 */

export type AppShellEntry = {
  /** What `current` names it by. */
  readonly id: string;
  /** Its name: the rail's `title` and what a screen reader says. */
  readonly label: string;
  /** A Lucide icon, drawn at 20px. */
  readonly icon: ReactNode;
  /** A router's link to its page: `<Link to={…} />`. */
  readonly link: RenderProp;
  /** A StatusDot on the icon's corner, only for a state worth saying. */
  readonly badge?: ReactNode;
  /** Whether it sits at the rail's foot, as Settings does. */
  readonly end?: boolean;
  /** Drawn faint, as a Plugin nothing uses yet: still a link, and whole while current. */
  readonly dimmed?: boolean;
  /** Its nested panel, a `Nested`: called only while it is the current entry. */
  readonly nested: () => ReactNode;
};

export type AppShellProps = {
  /** What a screen reader calls the rail: "Connect". */
  readonly 'aria-label': string;
  readonly entries: ReadonlyArray<AppShellEntry>;
  /** At the rail's very foot, below the `end` entries: one control that is no page, such as the Account Switcher's avatar. */
  readonly foot?: ReactNode;
  /** The id of the entry the route is in. */
  readonly current: string;
  /** Added to the frame, as a height for a shell that doesn't fill the screen. */
  readonly className?: string;
  /** The page the route names: a `Page`. */
  readonly children: ReactNode;
};

type Shared = {
  /** Whether the rail, the panel and the page stand side by side. */
  readonly sideBySide: boolean;
  /** Below `md`, whether the drawer is open; always true from it. */
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  /** Whether the shell has drawn once, so a page opened later fades in. */
  readonly drawn: RefObject<boolean>;
};

const ShellContext = createContext<Shared | null>(null);

/** The shell around a page: whether the drawer shows, and a way to open or shut it. */
export function useAppShell(): {
  readonly sideBySide: boolean;
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
} {
  const shell = useContext(ShellContext);
  return {
    sideBySide: shell?.sideBySide ?? true,
    open: shell?.open ?? true,
    setOpen: shell?.setOpen ?? noop,
  };
}

/** Whether an App Shell is around. */
export const useInShell = (): boolean => useContext(ShellContext) !== null;

/** Whether a page is opened after the shell first drew: it fades in then. */
export const useDrawnBefore = (): boolean =>
  useContext(ShellContext)?.drawn.current ?? false;

const noop = () => {};

const subscribeWidth = (onChange: () => void) => {
  if (typeof matchMedia !== 'function') return () => {};
  const list = matchMedia(SIDE_BY_SIDE);
  list.addEventListener('change', onChange);
  addEventListener('resize', onChange);
  return () => {
    list.removeEventListener('change', onChange);
    removeEventListener('resize', onChange);
  };
};

const sideBySideNow = () =>
  typeof matchMedia === 'function' && matchMedia(SIDE_BY_SIDE).matches;

/** How wide the drawer is: the whole screen. */
const useTravel = (): number =>
  useSyncExternalStore(
    subscribeWidth,
    () => Math.round(innerWidth * DRAWER_SHARE),
    () => 320,
  );

/** The App's frame: its rail, the current entry's nested panel, and the page. */
export function AppShell({ className, ...props }: AppShellProps) {
  return (
    <GestureProvider>
      <GestureZone className={cn(FRAME_CLASS, className)}>
        <Frame {...props} />
      </GestureZone>
    </GestureProvider>
  );
}

function Frame({
  entries,
  foot,
  current,
  children,
  ...props
}: Omit<AppShellProps, 'className'>) {
  const sideBySide = useSyncExternalStore(
    subscribeWidth,
    sideBySideNow,
    () => true,
  );
  const travel = useTravel();
  const sidebar = useSidebar({
    side: 'left',
    width: travel,
    stretch: 16,
    enabled: !sideBySide,
  });
  const { open, setOpen, x, progress, dragging } = sidebar;
  useEffect(() => {
    if (sideBySide && open) setOpen(false);
  }, [sideBySide, open, setOpen]);
  const drawn = useRef(false);
  useEffect(() => {
    drawn.current = true;
  }, []);
  const shared = useMemo<Shared>(
    () => ({ sideBySide, open: sideBySide || open, setOpen, drawn }),
    [sideBySide, open, setOpen],
  );
  const drawer = useRef<HTMLDivElement>(null);
  const covered = !sideBySide && open;
  useOpenDrawer(covered, drawer, setOpen);

  const pageX = useTransform(x, (at) => at + travel);
  const scale = useTransform(progress, (p) => 1 - PAGE_SCALE * p);
  const radius = useTransform(progress, (p) => PAGE_RADIUS * p);
  const dimShown = useTransform(progress, (p) =>
    p > 0 ? 'visible' : 'hidden',
  );
  const drawerX = useTransform(progress, (p) => `${-20 * (1 - p)}%`);
  const drawerShown = useTransform(progress, (p) =>
    p > 0 ? 'visible' : 'hidden',
  );

  const entry = entries.find((each) => each.id === current);
  const pageStyle: MotionStyle = sideBySide
    ? {}
    : {
        x: pageX,
        scale,
        borderRadius: radius,
        boxShadow: 'var(--elevation-edge)',
      };
  const drawerStyle: MotionStyle = sideBySide
    ? { visibility: 'visible' }
    : { width: travel, x: drawerX, visibility: drawerShown };

  return (
    <ShellContext value={shared}>
      <motion.div
        ref={drawer}
        tabIndex={-1}
        {...(sideBySide ? {} : { role: 'dialog', 'aria-modal': open })}
        aria-label={sideBySide ? undefined : props['aria-label']}
        inert={!sideBySide && !open && !dragging}
        style={drawerStyle}
        className={DRAWER_CLASS}
      >
        <Rail
          label={props['aria-label']}
          entries={entries}
          foot={foot}
          current={current}
        />
        <Panel
          current={current}
          onFollow={() => {
            if (!sideBySide) setOpen(false);
          }}
        >
          {entry?.nested()}
        </Panel>
      </motion.div>
      <motion.div style={pageStyle} className={PAGE_AREA_CLASS}>
        <div inert={covered} className={PAGE_INNER_CLASS}>
          {children}
        </div>
        {!sideBySide && (
          <motion.div
            aria-hidden
            data-app-shell-dim
            onClick={() => setOpen(false)}
            style={{ opacity: progress, visibility: dimShown }}
            className={cn(PAGE_DIM_CLASS, !open && 'pointer-events-none')}
          />
        )}
      </motion.div>
    </ShellContext>
  );
}

function Rail({
  label,
  entries,
  foot,
  current,
}: {
  readonly label: string;
  readonly entries: ReadonlyArray<AppShellEntry>;
  readonly foot: ReactNode;
  readonly current: string;
}) {
  const mark = useId();
  const still = useReducedMotion() === true;
  const draw = (entry: AppShellEntry) => (
    <Entry
      key={entry.id}
      entry={entry}
      current={entry.id === current}
      mark={mark}
      still={still}
    />
  );
  return (
    <nav aria-label={label} className={RAIL_CLASS}>
      {entries.filter((entry) => !entry.end).map(draw)}
      <div aria-hidden className={RAIL_SPACER_CLASS} />
      {entries.filter((entry) => entry.end).map(draw)}
      {foot}
    </nav>
  );
}

function Entry({
  entry,
  current,
  mark,
  still,
}: {
  readonly entry: AppShellEntry;
  readonly current: boolean;
  readonly mark: string;
  readonly still: boolean;
}) {
  const badge = entry.badge;
  return renderElement(
    'a',
    {
      'aria-label': entry.label,
      'aria-current': current ? 'page' : undefined,
      title: entry.label,
      'data-app-shell-entry': entry.id,
      'data-dimmed': entry.dimmed ? '' : undefined,
      className: ENTRY_CLASS,
      children: (
        <>
          {current && (
            <motion.span
              layoutId={`${mark}-mark`}
              transition={still ? { duration: 0 } : MARK_SPRING}
              className={ENTRY_MARK_CLASS}
            />
          )}
          {entry.icon}
          {badge !== undefined && badge !== null && badge !== false && (
            <span className={ENTRY_BADGE_CLASS}>{badge}</span>
          )}
        </>
      ),
    },
    entry.link,
  );
}

function Panel({
  current,
  onFollow,
  children,
}: {
  readonly current: string;
  readonly onFollow: () => void;
  readonly children: ReactNode;
}) {
  const still = useReducedMotion() === true;
  const shift = still ? 0 : SWAP_SHIFT;
  return (
    <div
      onClickCapture={(event) => {
        if ((event.target as Element).closest('a,button')) onFollow();
      }}
      className={PANEL_CLASS}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current}
          initial={{ opacity: 0, x: shift }}
          animate={{ opacity: 1, x: 0, transition: SWAP_IN }}
          exit={{ opacity: 0, x: -shift, transition: SWAP_OUT }}
          className="flex min-h-0 flex-1 flex-col"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * While the drawer is open below `md`: Esc shuts it, and the keyboard
 * starts on the panel's current row, else the drawer itself. As it shuts,
 * the keyboard goes back to the page.
 */
function useOpenDrawer(
  open: boolean,
  drawer: RefObject<HTMLDivElement | null>,
  setOpen: (open: boolean) => void,
) {
  const shut = useRef(() => setOpen(false));
  shut.current = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') shut.current();
    };
    addEventListener('keydown', onKey);
    const at = drawer.current;
    const first =
      at?.querySelector<HTMLElement>('[data-nested] [aria-current="page"]') ??
      at;
    first?.focus({ preventScroll: true });
    return () => {
      removeEventListener('keydown', onKey);
      if (at?.contains(document.activeElement))
        (document.activeElement as HTMLElement | null)?.blur();
    };
  }, [open, drawer]);
}
