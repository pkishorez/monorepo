import type { VNode } from 'snabbdom';
import { part } from '../shared/index.ts';
import type { Drawn, Part } from '../shared/index.ts';
import { PENDING } from './lazy.ts';

export interface Caught {
  readonly error: unknown;
  readonly retry: () => void;
}

export interface BoundaryOptions {
  readonly error: (caught: Caught) => Drawn;
  readonly pending: Drawn;
}

const drawBoundary = (
  part: Part,
  drawError: BoundaryOptions['error'],
  pending: Drawn,
  child: VNode,
): Drawn => {
  const failed = part.keep('failed', (): { by?: { error: unknown } } => ({}));
  part.provide(PENDING, pending);
  part.catches = (error) => {
    failed.by = { error };
    part.drawAgain();
  };
  if (!failed.by) return child;
  return drawError({
    error: failed.by.error,
    retry: () => {
      delete failed.by;
      part.drawAgain();
    },
  });
};

export const boundary = (
  child: VNode,
  { error, pending }: BoundaryOptions,
  key?: PropertyKey,
): VNode => part('kabuki-boundary', drawBoundary, [error, pending, child], key);
