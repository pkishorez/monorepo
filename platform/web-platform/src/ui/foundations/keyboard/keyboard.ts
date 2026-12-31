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
 * `useKeyboard`. `watchKeyboard` calls it. `open` is for a page
 * that was made shorter instead: the keyboard is up, and covers nothing.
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

const onServer = () => 0;

const keyboardUp = () => up;

const downOnServer = () => false;

/** Whether the keyboard is up, and how much of the page it covers. */
export const useKeyboard = (): KeyboardShown => {
  const covered = useSyncExternalStore(onKeyboard, keyboardHeight, onServer);
  const open = useSyncExternalStore(onKeyboard, keyboardUp, downOnServer);
  return { open, height: covered };
};
