import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { EASINGS, cn } from '../../foundations/index.ts';
import { DIM, DIM_FADE, DIM_HIDDEN } from './surfaces.ts';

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
