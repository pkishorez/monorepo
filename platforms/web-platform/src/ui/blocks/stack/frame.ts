import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { useWide, WIDE, wideNow } from '../../shared/index.ts';

/*
 * The two frames an app built on a Stack has: below WIDE a stack of phone
 * screens, from WIDE the screens side by side, a list as a column and
 * the rest in the main area. What the first paint needs is CSS, `lg:`
 * and the screen's own props; these hooks drive behavior only, so a
 * server-rendered first frame is right but for what they switch.
 */

/** Where this screen is drawn: a phone screen, the left column, or the main area. */
export type StackPlace = 'phone' | 'column' | 'main';

/** What the nearest StackScreen or StackAside is, from WIDE. */
export const PlaceContext = createContext<'column' | 'main' | null>(null);

/** Where the screen around this is drawn now; outside a screen, `main` from WIDE. */
export function useStackPlace(): StackPlace {
  const wide = useWide();
  const place = useContext(PlaceContext);
  return wide ? (place ?? 'main') : 'phone';
}

/** What takes keys while open: a key pressed under one is its own. */
const OVERLAY = '[role="dialog"],[role="alertdialog"],[role="menu"]';

/** Whether a dialog, a drawer or a menu is open: one that is drawn, and not shut and inert. */
export const overlayOpen = (): boolean =>
  Array.from(document.querySelectorAll(OVERLAY)).some(
    (element) => element.closest('[inert],[hidden]') === null,
  );

/** Whether a key pressed on `target` is typing: in a field, a select or editable text. */
const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.closest(
      'input,textarea,select,[contenteditable=""],[contenteditable="true"]',
    ) !== null);

/**
 * From WIDE only: runs `run` when `key` is pressed with no modifier, while
 * focus is not in an input, textarea, select or contenteditable and no
 * dialog, drawer or menu is open. Off below WIDE and while `enabled` is false.
 */
export function useShortcut(
  key: string,
  run: () => void,
  enabled = true,
): void {
  const wide = useWide();
  const latest = useRef(run);
  latest.current = run;
  const on = wide && enabled && key !== '';
  const press = useCallback(
    (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return;
      if (event.key.toLowerCase() !== key.toLowerCase()) return;
      if (typing(event.target) || overlayOpen()) return;
      event.preventDefault();
      latest.current();
    },
    [key],
  );
  useEffect(() => {
    if (!on) return;
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [on, press]);
}

export { useWide, WIDE, wideNow };
