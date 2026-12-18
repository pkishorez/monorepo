import { useSyncExternalStore } from 'react';

export type KeyboardShown = {
  /** Whether the keyboard is up, or on its way up. */
  readonly open: boolean;
  /** How much of the page it covers, in CSS pixels, once it is up. */
  readonly height: number;
};

const HEIGHT = '--keyboard-height';

const OPEN = 'data-keyboard-open';

const SEEN = 1;

const SHRUNK = 120;

const FIELD = 'input,textarea,[contenteditable]:not([contenteditable="false"])';

let height = 0;

let up = false;

const listeners = new Set<() => void>();

/** How much of the page the keyboard covers now, in CSS pixels. */
export const keyboardHeight = (): number => height;

/** Calls `listener` each time the keyboard comes, goes or changes height. */
export const onKeyboard = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Says how much of the page the keyboard covers.
 *
 * It sets `--keyboard-height` and `data-keyboard-open` on `<html>`, and every
 * `useKeyboard`. A page in a frame is told by the page around it, which
 * alone sees the keyboard. `open` is for a browser that shrinks the page
 * instead: the keyboard is up, and covers nothing.
 */
export const setKeyboard = (next: number, open = next > SEEN): void => {
  const covered = next > SEEN ? Math.round(next) : 0;
  if (covered === height && open === up) return;
  height = covered;
  up = open;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty(HEIGHT, `${covered}px`);
    root.toggleAttribute(OPEN, open);
  }
  for (const listener of listeners) listener();
};

type ShellKeyboardEvent = Event & { readonly keyboardHeight?: number };

/**
 * Follows the keyboard until the returned function is called.
 *
 * In an app's shell, the shell says as the keyboard starts to move; in a
 * browser, the visual viewport shows what it covers once it has moved, or
 * the page itself has shrunk. A page in a frame sees neither, so it watches
 * nothing.
 */
export const watchKeyboard = (): (() => void) => {
  if (typeof window === 'undefined' || window.parent !== window)
    return () => undefined;
  let fromShell = false;
  const view = window.visualViewport;
  const shown = (event: Event) => {
    fromShell = true;
    setKeyboard((event as ShellKeyboardEvent).keyboardHeight ?? 0);
  };
  const hidden = () => {
    fromShell = true;
    setKeyboard(0);
  };
  const tallest = { width: window.innerWidth, height: window.innerHeight };
  const shrunk = () => {
    const { innerWidth: width, innerHeight: height } = window;
    if (width !== tallest.width) Object.assign(tallest, { width, height });
    tallest.height = Math.max(tallest.height, height);
    return (
      tallest.height - height > SHRUNK &&
      window.matchMedia?.('(pointer: coarse)').matches === true &&
      document.activeElement?.matches(FIELD) === true
    );
  };
  const measured = () => {
    if (fromShell || view === null) return;
    const covered = window.innerHeight - view.height - view.offsetTop;
    setKeyboard(covered, covered > SEEN || shrunk());
  };
  addEventListener('keyboardWillShow', shown);
  addEventListener('keyboardWillHide', hidden);
  addEventListener('resize', measured);
  view?.addEventListener('resize', measured);
  view?.addEventListener('scroll', measured);
  measured();
  return () => {
    removeEventListener('keyboardWillShow', shown);
    removeEventListener('keyboardWillHide', hidden);
    removeEventListener('resize', measured);
    view?.removeEventListener('resize', measured);
    view?.removeEventListener('scroll', measured);
  };
};

const onServer = () => 0;

const keyboardUp = () => up;

const downOnServer = () => false;

/** Whether the keyboard is up, and how much of the page it covers. */
export const useKeyboard = (): KeyboardShown => {
  const covered = useSyncExternalStore(onKeyboard, keyboardHeight, onServer);
  const open = useSyncExternalStore(onKeyboard, keyboardUp, downOnServer);
  return { open, height: covered };
};
