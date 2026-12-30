import { useSyncExternalStore } from 'react';
import { matches } from '../screen/index.ts';
import { REDUCE_MOTION_ATTRIBUTE } from '../shared/index.ts';

/** What a person chose for motion: what the device says, or always one way. */
export type ReduceMotion = 'system' | 'on' | 'off';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Keeps motion down, lets it play, or leaves it to the device.
 *
 * It marks `<html>`, which every component, `motion-reduce:` and
 * `useReduceMotion` read. It lasts as long as the page: the app keeps the
 * choice.
 */
export const setReduceMotion = (choice: ReduceMotion): void => {
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute(REDUCE_MOTION_ATTRIBUTE);
  else root.setAttribute(REDUCE_MOTION_ATTRIBUTE, choice);
};

/** Whether nothing may travel or scale now, for code that starts motion itself. */
export const isMotionReduced = (): boolean => {
  if (typeof document === 'undefined') return false;
  const choice = document.documentElement.getAttribute(REDUCE_MOTION_ATTRIBUTE);
  return choice === null ? matches(QUERY) : choice === 'on';
};

const watch = (changed: () => void) => {
  const list = window.matchMedia?.(QUERY);
  const marked = new MutationObserver(changed);
  marked.observe(document.documentElement, {
    attributeFilter: [REDUCE_MOTION_ATTRIBUTE],
  });
  list?.addEventListener?.('change', changed);
  return () => {
    marked.disconnect();
    list?.removeEventListener?.('change', changed);
  };
};

const onServer = () => false;

/** Whether nothing may travel or scale, for a component to draw by. */
export const useReduceMotion = (): boolean =>
  useSyncExternalStore(watch, isMotionReduced, onServer);
