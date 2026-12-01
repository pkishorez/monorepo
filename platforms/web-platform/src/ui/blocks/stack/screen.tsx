import { ChevronLeftIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { Button } from '../../components/button/index.ts';
import { cn } from '../../foundations/index.ts';
import { useStack, useStackScroll, useStackSwipe } from './stack.tsx';
import {
  BACK_CLASS,
  BAR_CLASS,
  BAR_END_CLASS,
  BAR_ROW_CLASS,
  BAR_START_CLASS,
  BAR_SUBTITLE_CLASS,
  BAR_TITLE_CLASS,
  BAR_TITLE_TEXT_CLASS,
  CONTENT_BOTTOM_CLASS,
  CONTENT_CLASS,
  DOCK_CLASS,
  DOCK_INNER_CLASS,
  DOCK_REASON_CLASS,
  FILL_CLASS,
  LARGE_TITLE_CLASS,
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
 */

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
  className,
  children,
}: StackScreenProps) {
  useStackSwipe(swipe);
  const scroller = useRef<HTMLDivElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [under, setUnder] = useState(false);
  const [titled, setTitled] = useState(largeTitle === undefined);
  const hasLarge = largeTitle !== undefined && largeTitle !== null;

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

  const barTitle = (title !== undefined || subtitle !== undefined) && (
    <div
      aria-hidden={hasLarge || undefined}
      style={{ opacity: titled ? 1 : 0 }}
      className={BAR_TITLE_CLASS}
    >
      {title !== undefined &&
        (hasLarge ? (
          <span className={BAR_TITLE_TEXT_CLASS}>{title}</span>
        ) : (
          <h1 className={BAR_TITLE_TEXT_CLASS}>{title}</h1>
        ))}
      {subtitle !== undefined && (
        <span className={BAR_SUBTITLE_CLASS}>{subtitle}</span>
      )}
    </div>
  );

  return (
    <section className={cn(SCREEN_CLASS, className)}>
      <header data-under={under || undefined} className={BAR_CLASS}>
        <div className={BAR_ROW_CLASS}>
          <div className={BAR_START_CLASS}>{start}</div>
          {barTitle || <div />}
          <div className={BAR_END_CLASS}>{end}</div>
        </div>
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
              <h1 ref={heading} className={LARGE_TITLE_CLASS}>
                {largeTitle}
              </h1>
            )}
            {children}
          </div>
        </div>
      ) : (
        <div className={cn(FILL_CLASS, contentClassName)}>{children}</div>
      )}
      {dock}
    </section>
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
  readonly className?: string;
  /** The screen's one primary action, full width, or a field and its button. */
  readonly children: ReactNode;
};

/** The bar at the bottom of a screen: its one primary action, and why it is off when it is. */
export function Dock({ reason, className, children }: DockProps) {
  return (
    <div className={cn(DOCK_CLASS, className)}>
      <div className={DOCK_INNER_CLASS}>
        {children}
        {reason !== undefined && reason !== null && reason !== false && (
          <p className={DOCK_REASON_CLASS}>{reason}</p>
        )}
      </div>
    </div>
  );
}
