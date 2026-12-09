import { useSidebar } from '@kestack/use-gesture';
import { motion, useTransform } from 'motion/react';
import type { MotionStyle, MotionValue } from 'motion/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type {
  ComponentProps,
  CSSProperties,
  KeyboardEvent as KeyEvent,
  MouseEvent,
  ReactNode,
  RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import { cn } from '../../foundations/index.ts';
import { isUnder, useDrawerMotion, usePageMotion } from './effects.ts';
import type { SidebarEffect } from './effects.ts';
import {
  COLUMN,
  CONTENT_CLASS,
  CONTENT_FLAT,
  CONTENT_INNER_CLASS,
  CONTENT_UNDER_CLASS,
  DIM,
  DRAWER_CLASS,
  DRAWER_UNDER_CLASS,
  PAGE_DIM,
  PAGE_DIM_CLASS,
  HEADER_CLASS,
  HEADER_END_CLASS,
  HEADER_TITLE_CLASS,
  NARROW_ONLY,
  SCRIM_CLASS,
  SWIPES,
  WIDE,
} from './styles.ts';
import type { SidebarBreakpoint } from './styles.ts';

/*
 * A sidebar: a column beside the page on a wide screen, and on a phone a
 * drawer from the left that a swipe right from anywhere pulls out under
 * the finger, as far as it has gone. Let go past a third and it opens,
 * short of it and it slides back; a swipe left, a tap on the dim, Esc or
 * following a link in it closes it. Pulled past open it gives a little,
 * at most `stretch` px, and springs back. The swipe is use-gesture's
 * `useSidebar`, so it needs a Gesture Zone around where the swipe starts.
 *
 * `Sidebar` holds the state; `SidebarTrigger` opens it; `SidebarPanel`
 * is the one element that is a column from the breakpoint and the drawer
 * below it; `SidebarDrawer` is a drawer only, for a column the app draws
 * elsewhere, and can be put into another element, as a drawer opened
 * from inside a blurred header must be. While the drawer is open it is a
 * modal dialog: the page under it holds still, the keyboard starts in it,
 * and goes back to the trigger as it shuts. Shut, it is inert.
 * ↑ and ↓, Home and End move the keyboard among its links.
 */

type Shared = {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  readonly x: MotionValue<number>;
  readonly progress: MotionValue<number>;
  readonly dragging: boolean;
  /** Whether the screen is past the breakpoint, where there is no drawer. */
  readonly wide: boolean;
  readonly breakpoint: SidebarBreakpoint;
  readonly width: number;
  /** How far the drawer travels: `width`, unless 85% of the screen is less. */
  readonly travel: number;
  readonly effect: SidebarEffect;
  /** The panel's id, for the trigger's `aria-controls`. */
  readonly id: string;
  readonly trigger: RefObject<HTMLButtonElement | null>;
};

const Shared = createContext<Shared | null>(null);

const useShared = (part: string): Shared => {
  const shared = useContext(Shared);
  if (!shared)
    throw new Error(
      `[@kestack/web-platform] ${part} is used outside a Sidebar`,
    );
  return shared;
};

/** Whether `query` matches now, and again whenever that changes; `server` before the page runs. */
const useMedia = (query: string, server: boolean): boolean =>
  useSyncExternalStore(
    useCallback(
      (onChange: () => void) => {
        const list = matchMedia(query);
        list.addEventListener('change', onChange);
        return () => list.removeEventListener('change', onChange);
      },
      [query],
    ),
    () => matchMedia(query).matches,
    () => server,
  );

const onResize = (onChange: () => void) => {
  addEventListener('resize', onChange);
  return () => removeEventListener('resize', onChange);
};

/** How far the drawer travels: its width, unless 85% of the screen is less. */
const useTravel = (width: number): number =>
  useSyncExternalStore(
    onResize,
    () => Math.min(width, Math.round(innerWidth * 0.85)),
    () => width,
  );

export type SidebarProps = {
  /** Whether the drawer is open, when the app holds it. */
  readonly open?: boolean;
  /** Whether it starts open, when it holds itself. */
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  /** The drawer's width in px, never more than 85% of the screen: 304 by default. */
  readonly width?: number;
  /** Where it stops being a drawer: `md`, 768px, by default, or `lg`; `none` keeps it a drawer at every width. */
  readonly breakpoint?: SidebarBreakpoint;
  /** Whether a swipe moves the drawer: true by default. Its buttons, Esc and the dim still do. */
  readonly swipe?: boolean;
  /** How far past open a swipe may pull it, in px: 16 by default, 0 for a dead stop. */
  readonly stretch?: number;
  /**
   * How the drawer comes into view, and what the page does: `overlay`, the
   * default, over the page; `push`, `reveal`, `scale` or `door` move the
   * page, which must then be a `SidebarContent`.
   */
  readonly effect?: SidebarEffect;
  readonly children?: ReactNode;
};

/** Holds whether the drawer is open, for the trigger, the panel and the drawer inside it. */
export function Sidebar({
  open: held,
  defaultOpen,
  onOpenChange,
  width = 304,
  breakpoint = 'md',
  swipe = true,
  stretch = 16,
  effect = 'overlay',
  children,
}: SidebarProps) {
  const wide = useMedia(WIDE[breakpoint], breakpoint !== 'none');
  const swipes = useMedia(SWIPES[breakpoint], false);
  const travel = useTravel(width);
  const sidebar = useSidebar({
    side: 'left',
    width: travel,
    stretch,
    enabled: swipe && swipes,
    ...(held === undefined ? {} : { open: held }),
    ...(defaultOpen === undefined ? {} : { defaultOpen }),
    ...(onOpenChange ? { onOpenChange } : {}),
  });
  const { open, setOpen } = sidebar;
  // A drawer left open as the screen grows past it is shut, or the page
  // would stay held still under a column.
  useEffect(() => {
    if (wide && open) setOpen(false);
  }, [wide, open, setOpen]);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Shared
      value={{
        open,
        setOpen,
        x: sidebar.x,
        progress: sidebar.progress,
        dragging: sidebar.dragging,
        wide,
        breakpoint,
        width,
        travel,
        effect,
        id,
        trigger,
      }}
    >
      {children}
    </Shared>
  );
}

/** Whether the drawer is open, and a way to open or shut it: for a part of the app's own inside the sidebar. */
export function useSidebarState(): {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
} {
  const { open, setOpen } = useShared('useSidebarState');
  return { open, setOpen };
}

export type SidebarTriggerProps = Omit<ComponentProps<'button'>, 'type'> & {
  /**
   * What it is drawn as, such as a Button:
   * `render={<Button variant="ghost" size="icon" />}`. A plain `button`
   * by default.
   */
  readonly render?: RenderProp;
};

/** The button that opens the drawer, hidden from the breakpoint up. Give it an `aria-label` when it holds only an icon. */
export function SidebarTrigger({
  className,
  onClick,
  render,
  ...props
}: SidebarTriggerProps) {
  const { open, setOpen, id, breakpoint, trigger } =
    useShared('SidebarTrigger');
  return renderElement(
    'button',
    {
      ref: trigger,
      type: 'button',
      'aria-expanded': open,
      'aria-controls': id,
      ...props,
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(true);
      },
      className: cn(NARROW_ONLY[breakpoint], className),
    },
    render,
  );
}

export type SidebarCloseProps = Omit<ComponentProps<'button'>, 'type'> & {
  /** What it is drawn as, such as `<Button variant="ghost" size="icon" />`. */
  readonly render?: RenderProp;
};

/** A button that shuts the drawer. */
export function SidebarClose({ onClick, render, ...props }: SidebarCloseProps) {
  const { setOpen } = useShared('SidebarClose');
  return renderElement(
    'button',
    {
      type: 'button',
      ...props,
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(false);
      },
    },
    render,
  );
}

/**
 * A sidebar's header: its title in `text-bar` on the 16px gutter, and an
 * `end` for a button or two, as tall as a screen's bar, 52px, at every
 * pointer, so the two line up side by side.
 */
export function SidebarHeader({
  end,
  children,
}: {
  /** Buttons at its end: a `ghost` `size="icon"` Button, such as New. */
  readonly end?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={HEADER_CLASS}>
      <h2 className={HEADER_TITLE_CLASS}>{children}</h2>
      {end !== undefined && end !== null && (
        <div className={HEADER_END_CLASS}>{end}</div>
      )}
    </div>
  );
}

export type SidebarPanelProps = Omit<
  ComponentProps<'div'>,
  | 'id'
  | 'style'
  | 'onAnimationStart'
  | 'onAnimationEnd'
  | 'onAnimationIteration'
  | 'onDrag'
  | 'onDragStart'
  | 'onDragEnd'
> & {
  /** What a screen reader calls the drawer: "Chats", "Menu". */
  readonly 'aria-label': string;
  /** Whether following a link inside shuts the drawer: true by default. */
  readonly closeOnLink?: boolean;
  readonly style?: CSSProperties;
};

export type SidebarDrawerProps = SidebarPanelProps & {
  /** The element to draw it in, read once the page runs; where it is written by default. */
  readonly container?: () => Element | null;
};

/** A column from the breakpoint up, its width set by `className`; the drawer below it. */
export function SidebarPanel(props: SidebarPanelProps) {
  return <Panel {...props} column />;
}

/** The drawer alone, for a column the app draws elsewhere: nothing from the breakpoint up. */
export function SidebarDrawer({ container, ...props }: SidebarDrawerProps) {
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => {
    if (container) setHost(container());
  }, [container]);
  if (!container) return <Panel {...props} column={false} />;
  return host && createPortal(<Panel {...props} column={false} />, host);
}

export type SidebarContentProps = Omit<
  ComponentProps<'div'>,
  | 'style'
  | 'onAnimationStart'
  | 'onAnimationEnd'
  | 'onAnimationIteration'
  | 'onDrag'
  | 'onDragStart'
  | 'onDragEnd'
> & {
  readonly style?: CSSProperties;
};

/**
 * The page beside the sidebar: what moves as the drawer opens, under every
 * effect but `overlay`, and dims, a tap on it shutting the drawer. While
 * the drawer is open it is inert. From the breakpoint up it is a plain
 * element in the flow, beside the column. Put it next to the
 * `SidebarPanel`, in the same box, and give it the page's size.
 */
export function SidebarContent({
  className,
  style,
  children,
  ...props
}: SidebarContentProps) {
  const { open, setOpen, x, progress, wide, breakpoint, travel, effect } =
    useShared('SidebarContent');
  const moving = usePageMotion(effect, x, progress, travel);
  const dim = useTransform(progress, [0, 1], [0, PAGE_DIM]);
  const shown = useTransform(progress, (p) => (p > 0 ? 'visible' : 'hidden'));
  const moves = effect !== 'overlay' && !wide;
  return (
    <motion.div
      {...props}
      data-sidebar-content=""
      style={{ ...style, ...(moves ? moving : {}) } as MotionStyle}
      className={cn(
        CONTENT_CLASS,
        isUnder(effect) && CONTENT_UNDER_CLASS,
        CONTENT_FLAT[breakpoint],
        className,
      )}
    >
      <div inert={open && !wide} className={CONTENT_INNER_CLASS}>
        {children}
      </div>
      {effect !== 'overlay' && (
        <motion.div
          aria-hidden
          onClick={() => setOpen(false)}
          style={{ opacity: dim, visibility: shown }}
          className={cn(
            PAGE_DIM_CLASS,
            NARROW_ONLY[breakpoint],
            !open && 'pointer-events-none',
          )}
        />
      )}
    </motion.div>
  );
}

/** The links ↑/↓ move among: a link, or what a `SidebarLink` draws as. */
const LINKS = 'a[href],[data-sidebar-link]:not(:disabled)';

/** ↑/↓ to the link before or after the focused one, Home/End to the ends. */
const moveAmongLinks = (event: KeyEvent<HTMLDivElement>) => {
  const { key } = event;
  if (
    key !== 'ArrowDown' &&
    key !== 'ArrowUp' &&
    key !== 'Home' &&
    key !== 'End'
  )
    return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target as HTMLElement;
  if (target.closest('input,textarea,select,[contenteditable="true"]')) return;
  const links = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(LINKS),
  );
  const at = links.indexOf(target);
  if (at < 0 && key !== 'Home' && key !== 'End') return;
  const next =
    key === 'Home'
      ? 0
      : key === 'End'
        ? links.length - 1
        : Math.min(
            Math.max(at + (key === 'ArrowDown' ? 1 : -1), 0),
            links.length - 1,
          );
  const link = links[next];
  if (!link) return;
  event.preventDefault();
  link.focus();
};

function Panel({
  column,
  closeOnLink = true,
  className,
  style,
  onClick,
  onKeyDown,
  children,
  ...props
}: SidebarPanelProps & { readonly column: boolean }) {
  const {
    open,
    setOpen,
    x,
    progress,
    dragging,
    wide,
    breakpoint,
    width,
    travel,
    effect,
    id,
  } = useShared(column ? 'SidebarPanel' : 'SidebarDrawer');
  const drawer = !(column && wide);
  const panel = useRef<HTMLDivElement>(null);
  const moving = useDrawerMotion(effect, x, progress, travel);
  // Seen only once any of it is out, so its shadow never shows at the edge.
  const visibility = useTransform(progress, (p) =>
    p > 0 ? 'visible' : 'hidden',
  );
  const scrim = useTransform(progress, [0, 1], [0, DIM]);
  const shut = useRef(() => setOpen(false));
  shut.current = () => setOpen(false);

  useOpenDrawer(open && drawer, panel, shut);

  const closeOnFollow = (event: MouseEvent<HTMLDivElement>) => {
    onClick?.(event);
    if (
      closeOnLink &&
      drawer &&
      !event.defaultPrevented &&
      (event.target as Element).closest('a')
    )
      setOpen(false);
  };

  return (
    <>
      {effect === 'overlay' && (
        <motion.div
          aria-hidden
          onClick={() => setOpen(false)}
          style={{ opacity: scrim, visibility }}
          className={cn(
            SCRIM_CLASS,
            NARROW_ONLY[breakpoint],
            !open && 'pointer-events-none',
          )}
        />
      )}
      <motion.div
        ref={panel}
        tabIndex={-1}
        {...(drawer ? { role: 'dialog', 'aria-modal': open } : {})}
        inert={drawer && !open && !dragging}
        {...props}
        id={id}
        onClick={closeOnFollow}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented) moveAmongLinks(event);
        }}
        style={
          {
            ...style,
            ...moving,
            visibility,
            '--sidebar-width': `${width}px`,
          } as MotionStyle
        }
        className={cn(
          DRAWER_CLASS,
          isUnder(effect) && DRAWER_UNDER_CLASS,
          column ? COLUMN[breakpoint] : NARROW_ONLY[breakpoint],
          open && 'visible!',
          'outline-none',
          className,
        )}
      >
        {children}
      </motion.div>
    </>
  );
}

/**
 * While the drawer is open: Esc shuts it, the page under it holds still,
 * and the keyboard starts on what is marked `data-autofocus`, else the
 * current link, else the drawer itself. As it shuts, the keyboard goes
 * back to the trigger, if it was inside.
 */
function useOpenDrawer(
  open: boolean,
  panel: RefObject<HTMLDivElement | null>,
  shut: RefObject<() => void>,
) {
  const { trigger } = useShared('SidebarPanel');
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') shut.current();
    };
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const at = panel.current;
    const first =
      at?.querySelector<HTMLElement>('[data-autofocus]') ??
      at?.querySelector<HTMLElement>('[aria-current="page"]') ??
      at;
    first?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      if (at?.contains(document.activeElement))
        trigger.current?.focus({ preventScroll: true });
    };
  }, [open, panel, shut, trigger]);
}
