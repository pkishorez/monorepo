// oxlint-disable-next-line no-restricted-imports -- a blocker, the head and the scroll are the page around the app: only an effect may touch them.
import { use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { routingHooks } from '../../hooks/routing.ts';
import { useLive } from '../view/index.ts';
import { ModelContext, useFrame } from './outlet.tsx';

const hooks = routingHooks({
  useEffect,
  useFrame,
  useLayoutEffect,
  useLive,
  useModel: () => use(ModelContext)!,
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
