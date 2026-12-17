import { h } from 'snabbdom/build/h.js';
import type { VNode } from 'snabbdom';
import type { LiveInstance } from '../../../core/index.ts';
import { outletOf, outsideMount } from '../../../shared/routing/mount/index.ts';
import type { ErrorProps } from '../../../shared/routing/mount/index.ts';
import { boundary, keyed, part } from '../view/index.ts';
import type { Drawn, Part } from '../view/index.ts';
import { HERE, frameAt } from './frame.ts';
import type { JoinedRoute, RouteView } from './frame.ts';

export const defaultError = ({ error }: ErrorProps): Drawn =>
  h(
    'p',
    { attrs: { role: 'alert' } },
    error instanceof Error ? error.message : String(error),
  );

export const defaultNotFound = ({ path }: { readonly path: string }): Drawn =>
  h('p', `Not found: ${path}`);

export const guarded = (
  { view, error, pending }: JoinedRoute & { readonly view: RouteView },
  instance: LiveInstance<any>,
): VNode => boundary(view(instance), { error, pending }, keyed(instance));

const drawOutlet = (part: Part, fallback: Drawn): Drawn => {
  const here = part.find(HERE);
  const frame = frameAt(part, 'Router.outlet');
  if (!here) throw outsideMount('Router.outlet');
  here.drew = true;
  const { instance, route } = here;
  const { props, children } = instance;
  part.watch(
    instance.subscribe,
    () => instance.props !== props || instance.children !== children,
  );
  const shown = outletOf(route, props, children);
  switch (shown._tag) {
    case 'Nothing':
      return fallback;
    case 'NotFound':
      return frame.notFound({ path: shown.path });
    case 'Failed': {
      const { route: failed, error } = shown;
      return failed.error({ error, retry: () => frame.retry(error.url) });
    }
    case 'Pending':
      return shown.route.pending;
    case 'Child':
      return guarded(shown.route, shown.instance);
  }
};

/**
 * Where a View draws the Route under its own: that Route's View, its pending
 * element while its Static Data loads, its error View if it failed, or
 * `fallback` when there is none, as at a parent's own index.
 *
 * It is drawn again by itself as the app moves, not with the View around it.
 */
export const outlet = (fallback?: Drawn): VNode =>
  part('kabuki-outlet', drawOutlet, [fallback]);
