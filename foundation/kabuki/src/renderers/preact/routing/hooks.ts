import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'preact/hooks';
import { routingHooks } from '../../hooks/routing.ts';
import { useLive } from '../view/index.ts';
import { ModelContext, useFrame } from './outlet.tsx';

const hooks = routingHooks({
  useEffect,
  useFrame,
  useLayoutEffect,
  useLive,
  useModel: () => useContext(ModelContext)!,
  useRef,
  useState,
});

export const useHead = hooks.useHead;

export const useScroll = hooks.useScroll;

/** The Router, for a component drawn inside a mounted app: `useRouter<typeof routes>()`. */
export const useRouter = hooks.useRouter;

/**
 * Stops a move while `when` says so, Back and Forward included, until the user says.
 *
 * `proceed` makes the move, `reset` drops it. While `when` is `true`, closing
 * the page asks first.
 */
export const useBlocker = hooks.useBlocker;
