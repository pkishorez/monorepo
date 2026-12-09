import { PanelLeftIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode, RefObject } from 'react';
import { Button } from '../../components/button/index.ts';
import { cn } from '../../foundations/index.ts';
import { useAppShell, useDrawnBefore, useInShell } from './app-shell.tsx';
import {
  BAR_ACTION_CLASS,
  BAR_ACTION_REASON_CLASS,
  BAR_CLASS,
  BAR_DOCK_CLASS,
  BAR_END_CLASS,
  BAR_MENU_CLASS,
  BAR_ROW_CLASS,
  BAR_SUBTITLE_CLASS,
  BAR_TITLE_ALONE_CLASS,
  BAR_TITLE_CLASS,
  BAR_TITLE_TEXT_CLASS,
  CONTENT_BOTTOM_CLASS,
  CONTENT_CLASS,
  DOCK_CLASS,
  DOCK_INNER_CLASS,
  DOCK_REASON_CLASS,
  FILL_CLASS,
  PAGE_CLASS,
  PAGE_FADE,
  SCROLL_CLASS,
} from './styles.ts';

/*
 * One page of the shell: its bar (below `md` the button that opens the
 * drawer, then its title, then its own buttons), the scroller, and an
 * optional dock at its foot. The bar's hairline shows once anything has
 * scrolled under it. A page opened after the shell first drew fades in.
 * Its content sizes from the page, not the viewport: write `@md/page:`,
 * never `md:`, to change its layout.
 */

const BarContext = createContext<HTMLElement | null>(null);

export type PageProps = {
  /** Its title, in the bar: the page's one `h1`. */
  readonly title: ReactNode;
  /** A line under the title, such as where its data is from. */
  readonly subtitle?: ReactNode;
  /** The page's own buttons, at the bar's end. */
  readonly end?: ReactNode;
  /** Its one primary action, in a `Dock`. */
  readonly dock?: ReactNode;
  /** `false`: the content fills the page and scrolls itself, as a chat does. */
  readonly scroll?: boolean;
  /** The scroller, for the app to read or move. */
  readonly scrollRef?: RefObject<HTMLDivElement | null>;
  /** Added to the column the content sits in. */
  readonly contentClassName?: string;
  readonly children?: ReactNode;
};

/** A page: its bar, its content, and its dock. */
export function Page({
  title,
  subtitle,
  end,
  dock,
  scroll = true,
  scrollRef,
  contentClassName,
  children,
}: PageProps) {
  const { setOpen, open } = useAppShell();
  const inShell = useInShell();
  const still = useReducedMotion() === true;
  const fades = useDrawnBefore() && !still;
  const [under, setUnder] = useState(false);
  const [bar, setBar] = useState<HTMLDivElement | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);
  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      scroller.current = element;
      if (scrollRef) scrollRef.current = element;
    },
    [scrollRef],
  );
  const read = useCallback(() => {
    setUnder((scroller.current?.scrollTop ?? 0) > 2);
  }, []);
  useLayoutEffect(read, [read]);

  return (
    <motion.section
      data-place="page"
      initial={fades ? { opacity: 0 } : false}
      animate={{ opacity: 1, transition: PAGE_FADE }}
      className={PAGE_CLASS}
    >
      <header data-under={under || undefined} className={BAR_CLASS}>
        <div className={BAR_ROW_CLASS}>
          {inShell && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open sidebar"
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className={BAR_MENU_CLASS}
            >
              <PanelLeftIcon aria-hidden />
            </Button>
          )}
          <div
            className={cn(BAR_TITLE_CLASS, !inShell && BAR_TITLE_ALONE_CLASS)}
          >
            <h1 className={BAR_TITLE_TEXT_CLASS}>{title}</h1>
            {subtitle !== undefined && subtitle !== null && (
              <span className={BAR_SUBTITLE_CLASS}>{subtitle}</span>
            )}
          </div>
          <div ref={setBar} className={BAR_DOCK_CLASS} />
          {end !== undefined && end !== null && (
            <div className={BAR_END_CLASS}>{end}</div>
          )}
        </div>
      </header>
      {scroll ? (
        <div ref={attach} onScroll={read} className={SCROLL_CLASS}>
          <div
            className={cn(
              CONTENT_CLASS,
              !dock && CONTENT_BOTTOM_CLASS,
              contentClassName,
            )}
          >
            {children}
          </div>
        </div>
      ) : (
        <div className={cn(FILL_CLASS, contentClassName)}>{children}</div>
      )}
      <BarContext.Provider value={bar}>{dock}</BarContext.Provider>
    </motion.section>
  );
}

export type DockProps = {
  /** Why its action can't run now, said under it; nothing when it can. */
  readonly reason?: ReactNode;
  /** A key that presses its first enabled button, or focuses its first field: `'n'`. */
  readonly shortcut?: string;
  /**
   * Whether, from `md`, it moves to the page's bar, at its end: a button
   * there, its reason beside it, where a mouse finds a page's actions.
   * Below `md` it stays at the foot, under the thumb. Leave it off for a
   * field, which belongs at the foot everywhere.
   */
  readonly bar?: boolean;
  /** The page's one primary action, stretched to the dock's width, or a field and its button. */
  readonly children: ReactNode;
};

/** The bar at a page's foot: its one primary action, and why it is off when it is. */
export function Dock({ reason, shortcut, bar = false, children }: DockProps) {
  const box = useRef<HTMLDivElement>(null);
  const slot = useContext(BarContext);
  const { sideBySide } = useAppShell();
  useDockShortcut(box, shortcut);
  const why = reason !== undefined && reason !== null && reason !== false;
  if (bar && sideBySide)
    return (
      slot &&
      createPortal(
        <div ref={box} className={BAR_ACTION_CLASS}>
          {why && <p className={BAR_ACTION_REASON_CLASS}>{reason}</p>}
          {children}
        </div>,
        slot,
      )
    );
  return (
    <div className={DOCK_CLASS}>
      <div ref={box} className={DOCK_INNER_CLASS}>
        {children}
        {why && <p className={DOCK_REASON_CLASS}>{reason}</p>}
      </div>
    </div>
  );
}

/** What takes keys while open: a key pressed under one is its own. */
const OVERLAY =
  '[role="dialog"][aria-modal="true"],[role="alertdialog"],[role="menu"]';

const overlayOpen = (): boolean =>
  Array.from(document.querySelectorAll(OVERLAY)).some(
    (element) => element.closest('[inert],[hidden]') === null,
  );

const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.closest('input,textarea,select,[contenteditable="true"]') !== null);

/**
 * Runs `run` when `key` is pressed with no modifier, while focus is not in
 * a field and no dialog, drawer or menu is open. Off while `enabled` is false.
 */
export function useShortcut(
  key: string,
  run: () => void,
  enabled = true,
): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!enabled || key === '') return;
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return;
      if (event.key.toLowerCase() !== key.toLowerCase()) return;
      if (typing(event.target) || overlayOpen()) return;
      event.preventDefault();
      latest.current();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [key, enabled]);
}

const targetOf = (box: HTMLElement | null): HTMLElement | null =>
  box?.querySelector<HTMLElement>(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]),textarea',
  ) ??
  box?.querySelector<HTMLElement>('button:not(:disabled)') ??
  null;

function useDockShortcut(
  box: RefObject<HTMLDivElement | null>,
  shortcut: string | undefined,
) {
  const key = shortcut ?? '';
  useLayoutEffect(() => {
    const target = key === '' ? null : targetOf(box.current);
    if (!target) return;
    target.setAttribute('aria-keyshortcuts', key);
    return () => {
      target.removeAttribute('aria-keyshortcuts');
    };
  });
  useShortcut(key, () => {
    const target = targetOf(box.current);
    if (target instanceof HTMLButtonElement) target.click();
    else target?.focus();
  });
}
