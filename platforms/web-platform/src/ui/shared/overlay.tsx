import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { EASINGS, cn } from '../foundations/index.ts';
import { DIM, DIM_FADE, DIM_HIDDEN } from './surfaces.ts';

/*
 * The dim behind an open popup. It is put at the end of `<body>`, outside
 * whatever holds the control, so its layer, `z-overlay`, counts across the
 * whole page and covers the sticky bars too. The control lifts itself
 * above it with `z-lifted`, and the popup sits in the browser's top layer
 * above both. It fades in on the floating layers' timing and out on the
 * step below, its blur coming and going with it. Screen readers skip it, and presses pass through it to
 * what the popup does with a press outside. It is drawn only in the
 * browser, after the page has hydrated. Outside the element marked with
 * a theme, it carries the new UI's curves itself, so it fades on the
 * same curves as the popup above it.
 */

export const OVERLAY_CLASS = cn(
  'pointer-events-none fixed inset-0 z-overlay',
  DIM,
  DIM_FADE,
  DIM_HIDDEN,
  'duration-150 ease-in data-open:opacity-100 data-open:backdrop-blur-[6px] data-open:duration-200 data-open:ease-out',
);

const subscribe = () => () => {};

const CURVES = Object.fromEntries(
  EASINGS.map((easing) => [
    `--ease-${easing.name}`,
    `cubic-bezier(${easing.curve.join(', ')})`,
  ]),
) as CSSProperties;

/** The dim, shown while `open`. */
export function Overlay({ open }: { readonly open: boolean }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!inBrowser) return null;
  return createPortal(
    <div
      aria-hidden="true"
      data-slot="overlay"
      data-open={open ? '' : undefined}
      className={OVERLAY_CLASS}
      style={CURVES}
    />,
    document.body,
  );
}
