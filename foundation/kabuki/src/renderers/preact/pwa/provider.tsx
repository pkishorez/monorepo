/* @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import { PwaContext, useStartedPwa } from './hooks.ts';

/**
 * Registers the service worker after mount (never during SSR) and gives
 * `usePwa` its status.
 *
 * Render it once, in the root route.
 */
export const PwaProvider = ({
  children,
}: {
  readonly children?: ComponentChildren;
}): ComponentChildren => (
  <PwaContext value={useStartedPwa()}>{children}</PwaContext>
);
