import { createContext } from 'preact';
import { useSyncExternalStore } from 'preact/compat';
import { useContext, useRef } from 'preact/hooks';
import type { Drawing } from '../../../../shared/app/index.ts';
import { viewHooks } from '../../../hooks/view.ts';

export const AppContext = createContext<Drawing | undefined>(undefined);

const hooks = viewHooks({
  useDrawing: () => useContext(AppContext),
  useRef,
  useSyncExternalStore,
});

export const useReading = hooks.useReading;

/**
 * Reads one fixed Child from its parent's View: its Model, State, Props and
 * data; `undefined` when there is none or once it has stopped, unless its
 * parent stopped too, while its View is still drawn: then as last read.
 *
 * The component re-renders when they change, or, given a selector, only when
 * what it picks changes. For drawing only: what a parent must act on, it owns.
 */
export const useChild = hooks.useChild;

/**
 * Reads a slot of keyed Children from their parent's View, in the slot's order,
 * leaving out any that stopped, unless their parent stopped too, while its View
 * is still drawn: then as last read.
 *
 * The component re-renders when one of them changes or the list does, or, given
 * a selector, only when what it picks from one of them changes or the list
 * does.
 */
export const useChildren = hooks.useChildren;

/**
 * Whether the app is drawn as it is now, not at a past Snapshot, as Time
 * Travel shows it: what an effect that touches the page around the app, like
 * its scroll, reads first.
 *
 * Outside an app, always; on a server, never.
 */
export const useLive = hooks.useLive;
