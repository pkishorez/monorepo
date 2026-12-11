import type { AnyRoute, RedirectTo } from './route/index.ts';
import { NotFoundError, RedirectError } from './route/index.ts';

/** A Loader's failure: the place it was asked for is not found. */
export const notFound = () => new NotFoundError();

export interface RedirectOptions {
  readonly permanent?: boolean;
}

export type Href = `http://${string}` | `https://${string}`;

/**
 * A Loader's failure: the app goes to `route` instead, in place of the move
 * that asked; or, given a whole URL, leaves for it.
 *
 * Either replaces the entry.
 */
export function redirect<R extends AnyRoute>(
  route: R,
  options?: RedirectOptions,
): RedirectTo<R>;
export function redirect(
  href: Href,
  options?: RedirectOptions,
): RedirectTo<never>;
export function redirect(to: AnyRoute | Href, options: RedirectOptions = {}) {
  if (typeof to === 'string' && !/^https?:\/\//i.test(to))
    throw new Error(
      `[@kestack/kabuki/routing] a Redirect leaves only for an http or https URL, not ${to}`,
    );
  return new RedirectError({
    ...(typeof to === 'string' ? { href: to } : { route: to }),
    ...(options.permanent ? { permanent: true } : {}),
  });
}
