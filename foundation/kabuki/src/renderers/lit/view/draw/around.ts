import type { Held, OnLazyView } from '../../../../shared/app/index.ts';

type Within = Held & { readonly parent?: Within | undefined };

export const nearest = <T>(
  kept: WeakMap<object, T>,
  instance: Held | undefined,
): T | undefined => {
  for (let at = instance as Within | undefined; at; at = at.parent) {
    const found = kept.get(at);
    if (found !== undefined) return found;
  }
  return undefined;
};

export interface DrawnApp {
  readonly live: boolean;
  readonly fallback?: unknown;
  readonly onLazyView?: OnLazyView | undefined;
}

export const apps = new WeakMap<object, DrawnApp>();

export interface Catcher {
  readonly pending: unknown;
  readonly failed: boolean;
  readonly above: Held | undefined;
  fail(error: unknown): void;
}

export const boundaries = new WeakMap<object, Catcher>();

export const raise = (at: Held | undefined, error: unknown): void => {
  const boundary = nearest(boundaries, at);
  if (!boundary) throw error;
  try {
    boundary.fail(error);
  } catch (next) {
    raise(boundary.above, next);
  }
};

export const pendingOf = (instance: Held): unknown => {
  const boundary = nearest(boundaries, instance);
  return boundary ? boundary.pending : nearest(apps, instance)?.fallback;
};
