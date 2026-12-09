import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode, RefObject } from 'react';
import { cn } from '../../foundations/index.ts';
import { DockSlotContext, UnderContext } from '../../shared/index.ts';
import {
  BAR_ACTION_CLASS,
  BAR_ACTION_REASON_CLASS,
  CONTENT_BOTTOM_CLASS,
  CONTENT_CLASS,
  DOCK_CLASS,
  DOCK_INNER_CLASS,
  DOCK_REASON_CLASS,
  FILL_CLASS,
  PAGE_CLASS,
  SCROLL_CLASS,
  WIDE,
} from './styles.ts';

/*
 * One screen: its `Header`, the one element that scrolls, and an optional
 * dock at its foot. The header's hairline shows once anything has scrolled
 * under it. It fills the box it is in, so it sits beside a sidebar, above
 * a tab bar or alone the same way. Its content sizes from the page, not
 * the viewport: write `@md/page:`, never `md:`, to change its layout.
 */

const SlotContext = createContext<HTMLElement | null>(null);

export type PageProps = {
  /** Its header, a `Header`: what is above what scrolls. */
  readonly header?: ReactNode;
  /** Its one primary action, in a `Dock`. */
  readonly dock?: ReactNode;
  /** `false`: the content fills the page and scrolls itself, as a chat does; its `Header` then shows its hairline as its own `under` says. */
  readonly scroll?: boolean;
  /** The scroller, for the app to read or move. */
  readonly scrollRef?: RefObject<HTMLDivElement | null>;
  /** Added to the column the content sits in. */
  readonly contentClassName?: string;
  readonly children?: ReactNode;
};

/** A page: its header, its content, and its dock. */
export function Page({
  header,
  dock,
  scroll = true,
  scrollRef,
  contentClassName,
  children,
}: PageProps) {
  const [under, setUnder] = useState(false);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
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
    <section data-place="page" className={PAGE_CLASS}>
      <UnderContext value={scroll ? under : null}>
        <DockSlotContext value={setSlot}>{header}</DockSlotContext>
      </UnderContext>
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
      <SlotContext value={slot}>{dock}</SlotContext>
    </section>
  );
}

const subscribeWide = (onChange: () => void) => {
  if (typeof matchMedia !== 'function') return () => {};
  const list = matchMedia(WIDE);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

const wideNow = () =>
  typeof matchMedia === 'function' && matchMedia(WIDE).matches;

export type DockProps = {
  /** Why its action can't run now, said under it; nothing when it can. */
  readonly reason?: ReactNode;
  /** A key that presses its first enabled button, or focuses its first field: `'n'`. */
  readonly shortcut?: string;
  /**
   * Whether, from `md`, it moves to the page's header, at its end: a
   * button there, its reason beside it, where a mouse finds a page's
   * actions. Below `md` it stays at the foot, under the thumb. Leave it
   * off for a field, which belongs at the foot everywhere.
   */
  readonly bar?: boolean;
  /** The page's one primary action, stretched to the dock's width, or a field and its button. */
  readonly children: ReactNode;
};

/** The bar at a page's foot: its one primary action, and why it is off when it is. */
export function Dock({ reason, shortcut, bar = false, children }: DockProps) {
  const box = useRef<HTMLDivElement>(null);
  const slot = useContext(SlotContext);
  const wide = useSyncExternalStore(subscribeWide, wideNow, () => false);
  useDockShortcut(box, shortcut);
  const why = reason !== undefined && reason !== null && reason !== false;
  if (bar && wide && slot)
    return createPortal(
      <div ref={box} className={BAR_ACTION_CLASS}>
        {why && <p className={BAR_ACTION_REASON_CLASS}>{reason}</p>}
        {children}
      </div>,
      slot,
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
