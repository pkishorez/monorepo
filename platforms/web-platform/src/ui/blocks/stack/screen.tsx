import { ChevronLeftIcon } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../components/button/index.ts';
import { cn } from '../../foundations/index.ts';
import { useShell } from '../shell/index.ts';
import { PlaceContext, useShortcut, useStackPlace, useWide } from './frame.ts';
import {
  useStack,
  useStackColumn,
  useStackScroll,
  useStackShown,
  useStackSwipe,
} from './stack.tsx';
import {
  BACK_CLASS,
  BAR_CLASS,
  BAR_END_CLASS,
  BAR_ROW_CLASS,
  BAR_SPACER_CLASS,
  BAR_START_CLASS,
  BAR_SUBTITLE_CLASS,
  BAR_TITLE_CLASS,
  BAR_TITLE_TEXT_CLASS,
  COLUMN_HIDDEN_CLASS,
  COLUMN_SCREEN_CLASS,
  COLUMN_TITLE_CLASS,
  CONTENT_BOTTOM_CLASS,
  CONTENT_CLASS,
  DOCK_CAPTION_CLASS,
  DOCK_CLASS,
  DOCK_HEADER_ACTIONS_CLASS,
  DOCK_HEADER_CLASS,
  DOCK_HEADER_REASON_CLASS,
  DOCK_INNER_CLASS,
  DOCK_REASON_CLASS,
  DOCK_TOP_CLASS,
  DOCK_TOP_REASON_CLASS,
  DOCK_TOP_ROW_CLASS,
  FILL_CLASS,
  LARGE_TITLE_CLASS,
  MAIN_SCREEN_CLASS,
  SCREEN_CLASS,
  SCROLL_CLASS,
} from './styles.ts';

/*
 * One screen of a stack: the bar (where back goes, a title, the screen's
 * own buttons at the end), the scroller with an optional large title at
 * its top, and an optional dock. With a large title, the bar's title
 * shows only once the large one has scrolled under the bar; the bar's
 * hairline shows once anything has. Its scroller opens where the stack
 * last saw this screen scrolled, and tells the stack as it scrolls.
 *
 * From WIDE a `column` screen is a list beside the main area: its title
 * always in its header, no large title, no start. A main screen's bar
 * has its title on the left, then its end, then the dock, which moves up
 * from the bottom into it; its start shows only when nothing else on
 * screen leads back. The dock finds its place through the slots the
 * screen gives it.
 */

/** Where a Dock goes from WIDE: the header's end, the caption row under it, the top of the content. */
type Slots = {
  readonly end: HTMLElement | null;
  readonly caption: HTMLElement | null;
  readonly top: HTMLElement | null;
};

const SlotsContext = createContext<Slots | null>(null);

export type StackScreenProps = {
  /** The bar's start: a `StackBack`, or the app's name on the first screen. */
  readonly start?: ReactNode;
  /** The bar's title: shown at once without a `largeTitle`, else once it has scrolled away. */
  readonly title?: ReactNode;
  /** A line under the bar's title, such as where the screen's data is from. */
  readonly subtitle?: ReactNode;
  /** The bar's end: the screen's own buttons, 44px each. */
  readonly end?: ReactNode;
  /** The screen's large title, its one `h1`, at the top of the scroller. */
  readonly largeTitle?: ReactNode;
  /** The screen's one primary action, in a `Dock`. */
  readonly dock?: ReactNode;
  /** Whether a swipe right takes it back: true unless a sheet covers it, or a right swipe means something else here. */
  readonly swipe?: boolean;
  /** `false`: the content fills the screen and scrolls itself, as a chat does. */
  readonly scroll?: boolean;
  /** The scroller, for the app to read or move. */
  readonly scrollRef?: RefObject<HTMLDivElement | null>;
  /** Added to the column the content sits in. */
  readonly contentClassName?: string;
  /** Added to the bar's row, as `max-w-…` to line it up with content wider than the column. */
  readonly barClassName?: string;
  /**
   * A list: from WIDE it stands as the left column, below the top screen
   * or on top beside the stack's `empty`. Its title is the column header's,
   * always shown; its `start` is not drawn.
   */
  readonly column?: boolean;
  /** From WIDE, a column of the screen's own beside it: a `StackAside`. Nothing below WIDE. */
  readonly aside?: ReactNode;
  readonly className?: string;
  readonly children?: ReactNode;
};

/** A screen of a stack: its bar, its content, and its dock. */
export function StackScreen({
  start,
  title,
  subtitle,
  end,
  largeTitle,
  dock,
  swipe = true,
  scroll = true,
  scrollRef,
  contentClassName,
  barClassName,
  column = false,
  aside,
  className,
  children,
}: StackScreenProps) {
  useStackSwipe(swipe);
  useStackColumn(column);
  const wide = useWide();
  const stack = useStack();
  const shell = useShell();
  const [endSlot, setEndSlot] = useState<HTMLElement | null>(null);
  const [captionSlot, setCaptionSlot] = useState<HTMLElement | null>(null);
  const [topSlot, setTopSlot] = useState<HTMLElement | null>(null);
  const slots = useMemo<Slots>(
    () => ({ end: endSlot, caption: captionSlot, top: topSlot }),
    [endSlot, captionSlot, topSlot],
  );
  // From WIDE a column's title is its header's, always seen; a main screen
  // leads back only when no column below and no Shell's nav already do.
  const asColumn = wide && column;
  const leads = !(
    wide &&
    (column || stack?.belowIsColumn === true || shell.nav)
  );
  const scroller = useRef<HTMLDivElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [under, setUnder] = useState(false);
  const [titled, setTitled] = useState(largeTitle === undefined);
  const hasLarge = largeTitle !== undefined && largeTitle !== null && !asColumn;

  const read = useCallback(() => {
    const at = scroller.current;
    if (!at) return;
    setUnder(at.scrollTop > 2);
    const large = heading.current;
    setTitled(
      !large ||
        at.scrollTop > Math.max(0, large.offsetTop + large.offsetHeight - 8),
    );
  }, []);

  useEffect(() => {
    read();
  }, [read, hasLarge]);

  const memory = useStackScroll();
  useLayoutEffect(() => {
    const at = scroller.current;
    if (at) at.scrollTop = memory.restore();
    read();
  }, [memory, read]);

  const scrolled = useCallback(() => {
    read();
    memory.keep(scroller.current?.scrollTop ?? 0);
  }, [read, memory]);

  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      scroller.current = element;
      if (scrollRef) scrollRef.current = element;
    },
    [scrollRef],
  );

  const named = asColumn ? (title ?? largeTitle) : title;
  const barTitle = (named !== undefined || subtitle !== undefined) && (
    <div
      aria-hidden={(hasLarge && !asColumn) || undefined}
      style={{ opacity: titled || asColumn ? 1 : 0 }}
      className={cn(BAR_TITLE_CLASS, column && COLUMN_TITLE_CLASS)}
    >
      {named !== undefined &&
        (asColumn ? (
          <h2 className={BAR_TITLE_TEXT_CLASS}>{named}</h2>
        ) : hasLarge ? (
          <span className={BAR_TITLE_TEXT_CLASS}>{named}</span>
        ) : (
          <h1 className={BAR_TITLE_TEXT_CLASS}>{named}</h1>
        ))}
      {subtitle !== undefined && (
        <span className={BAR_SUBTITLE_CLASS}>{subtitle}</span>
      )}
    </div>
  );
  const top = <div ref={setTopSlot} className="contents" />;

  const screen = (
    <section
      data-place={wide ? (column ? 'column' : 'main') : 'phone'}
      className={cn(
        SCREEN_CLASS,
        column ? COLUMN_SCREEN_CLASS : MAIN_SCREEN_CLASS,
        className,
      )}
    >
      <header data-under={under || undefined} className={BAR_CLASS}>
        <div className={cn(BAR_ROW_CLASS, barClassName)}>
          <div className={cn(BAR_START_CLASS, column && COLUMN_HIDDEN_CLASS)}>
            {leads && start}
          </div>
          {barTitle || <div />}
          <div aria-hidden className={BAR_SPACER_CLASS} />
          <div className={BAR_END_CLASS}>{end}</div>
          <div ref={setEndSlot} className="contents" />
        </div>
        <div ref={setCaptionSlot} className="contents" />
      </header>
      {scroll ? (
        <div
          ref={attach}
          data-stack-scroll
          onScroll={scrolled}
          className={SCROLL_CLASS}
        >
          <div
            className={cn(
              CONTENT_CLASS,
              !dock && CONTENT_BOTTOM_CLASS,
              contentClassName,
            )}
          >
            {hasLarge && (
              <h1
                ref={heading}
                className={cn(LARGE_TITLE_CLASS, column && COLUMN_HIDDEN_CLASS)}
              >
                {largeTitle}
              </h1>
            )}
            {top}
            {children}
          </div>
        </div>
      ) : (
        <div className={cn(FILL_CLASS, contentClassName)}>
          {top}
          {children}
        </div>
      )}
      {dock}
    </section>
  );

  return (
    <PlaceContext value={column ? 'column' : 'main'}>
      <SlotsContext value={slots}>
        {wide && aside}
        {screen}
      </SlotsContext>
    </PlaceContext>
  );
}

export type StackBackProps = {
  /** Where back goes, such as the screen below's name. */
  readonly children: ReactNode;
  /**
   * Where back goes when nothing is below, as when the app opened on this
   * screen from a link: the app moves there itself.
   */
  readonly onUp?: () => void;
  /** What a screen reader says, when the label alone doesn't: "Back to Connect". */
  readonly 'aria-label'?: string;
  readonly className?: string;
};

/** The bar's back button: a chevron and where it goes. It takes the screen off as a swipe would. */
export function StackBack({
  children,
  onUp,
  className,
  ...props
}: StackBackProps) {
  const stack = useStack();
  const place = useStackPlace();
  const shell = useShell();
  // From WIDE something else on screen leads back: the column, or the Shell's nav.
  if (
    place === 'column' ||
    (place === 'main' && (stack?.belowIsColumn === true || shell.nav))
  )
    return null;
  return (
    <Button
      variant="ghost"
      aria-label={props['aria-label']}
      onClick={() => {
        if (stack?.hasBelow) stack.back();
        else onUp?.();
      }}
      className={cn(BACK_CLASS, className)}
    >
      <ChevronLeftIcon aria-hidden />
      <span className="truncate">{children}</span>
    </Button>
  );
}

export type DockProps = {
  /** Why its action can't run now, said under it; nothing when it can. */
  readonly reason?: ReactNode;
  /** From WIDE: `header` (default) puts it at the header's end; `top` makes it a row at the top of the content, for a field and its button. */
  readonly wide?: 'header' | 'top';
  /** From WIDE, a key that presses its first enabled button, or focuses its first input: `'n'`. Sets `aria-keyshortcuts` and adds "(N)" to the button's `title`. */
  readonly shortcut?: string;
  readonly className?: string;
  /** The screen's one primary action, stretched to the dock's width, or a field and its button. */
  readonly children: ReactNode;
};

/**
 * The bar at the bottom of a screen: its one primary action, and why it
 * is off when it is. From WIDE, in a StackScreen, it moves to where the
 * pointer is: the header's end, or the top of the content.
 */
export function Dock({
  reason,
  wide: at = 'header',
  shortcut,
  className,
  children,
}: DockProps) {
  const wide = useWide();
  const place = useStackPlace();
  const slots = useContext(SlotsContext);
  const box = useRef<HTMLDivElement>(null);
  useDockShortcut(box, shortcut);
  const why = reason !== undefined && reason !== null && reason !== false;

  if (wide && slots && place !== 'phone') {
    if (at === 'top')
      return (
        slots.top &&
        createPortal(
          <div ref={box} className={cn(DOCK_TOP_CLASS, className)}>
            <div className={DOCK_TOP_ROW_CLASS}>{children}</div>
            {why && <p className={DOCK_TOP_REASON_CLASS}>{reason}</p>}
          </div>,
          slots.top,
        )
      );
    if (!slots.end) return null;
    if (place === 'column')
      return (
        <>
          {createPortal(
            <div ref={box} className={cn(DOCK_HEADER_CLASS, className)}>
              <div className={DOCK_HEADER_ACTIONS_CLASS}>{children}</div>
            </div>,
            slots.end,
          )}
          {why &&
            slots.caption &&
            createPortal(
              <p className={DOCK_CAPTION_CLASS}>{reason}</p>,
              slots.caption,
            )}
        </>
      );
    return createPortal(
      <div ref={box} className={cn(DOCK_HEADER_CLASS, className)}>
        {why && <p className={DOCK_HEADER_REASON_CLASS}>{reason}</p>}
        <div className={DOCK_HEADER_ACTIONS_CLASS}>{children}</div>
      </div>,
      slots.end,
    );
  }

  return (
    <div className={cn(DOCK_CLASS, className)}>
      <div ref={box} className={DOCK_INNER_CLASS}>
        {children}
        {why && <p className={DOCK_REASON_CLASS}>{reason}</p>}
      </div>
    </div>
  );
}

/** What a dock's shortcut acts on: its first field, else its first enabled button, else its first button. */
const targetOf = (box: HTMLElement | null): HTMLElement | null =>
  box?.querySelector<HTMLElement>(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]),textarea',
  ) ??
  box?.querySelector<HTMLElement>('button:not(:disabled)') ??
  box?.querySelector<HTMLElement>('button') ??
  null;

/**
 * From WIDE, the dock's key: it focuses the dock's field or presses its
 * button, and says so on it, in `aria-keyshortcuts` and the button's
 * `title`. Off while the dock's layer isn't drawn.
 */
function useDockShortcut(
  box: RefObject<HTMLDivElement | null>,
  shortcut: string | undefined,
) {
  const wide = useWide();
  const shown = useStackShown();
  const key = shortcut ?? '';
  const on = wide && key !== '';
  useLayoutEffect(() => {
    const target = on ? targetOf(box.current) : null;
    if (!target) return;
    const label = key.length === 1 ? key.toUpperCase() : key;
    const title = target.getAttribute('title');
    target.setAttribute('aria-keyshortcuts', key);
    if (target instanceof HTMLButtonElement) {
      const name =
        title ??
        target.getAttribute('aria-label') ??
        target.textContent?.trim() ??
        '';
      target.setAttribute('title', `${name} (${label})`);
    }
    return () => {
      target.removeAttribute('aria-keyshortcuts');
      if (title === null) target.removeAttribute('title');
      else target.setAttribute('title', title);
    };
  });
  useShortcut(
    key,
    () => {
      const target = targetOf(box.current);
      if (!target) return;
      if (target instanceof HTMLButtonElement) {
        if (!target.disabled) target.click();
      } else target.focus();
    },
    on && shown,
  );
}
