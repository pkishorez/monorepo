import { html, nothing } from 'lit-html';
import { directive } from 'lit-html/directive.js';
import type { DirectiveResult } from 'lit-html/directive.js';
import type { Held } from '../../../shared/app/index.ts';
import { outletOf, outsideMount } from '../../../shared/routing/mount/index.ts';
import { Placed, nearest } from '../view/index.ts';
import type { Self } from '../view/index.ts';
import { checkOutlet, drawRoute, heres, routerOf } from './frame.ts';
import type { Parts } from './frame.ts';

export const defaultError: Parts['error'] = ({ error }) =>
  html`<p role="alert">
    ${error instanceof Error ? error.message : String(error)}
  </p>`;

export const defaultNotFound: Parts['notFound'] = ({ path }) =>
  html`<p>Not found: ${path}</p>`;

class OutletDirective extends Placed {
  protected at: Held | undefined;

  render(self: Self, fallback: unknown = nothing): unknown {
    this.at = self.place.instance;
    const router = routerOf(self, 'Router.outlet');
    const here = nearest(heres, this.at);
    if (!here) throw outsideMount('Router.outlet');
    here.drewOutlet = true;
    const { instance, route } = here;
    const follow = [instance.subscribe];
    const shown = outletOf(
      route,
      this.read(follow, () => instance.props),
      this.read(follow, () => instance.children),
    );
    switch (shown._tag) {
      case 'Nothing':
        return fallback;
      case 'NotFound':
        return router.notFound({ self, path: shown.path });
      case 'Failed': {
        const { route: failed, error } = shown;
        const retry = () => router.retry(error.url);
        return failed.error({ self, error, retry });
      }
      case 'Pending':
        return shown.route.pending ?? nothing;
      case 'Child': {
        const kid = shown.instance as unknown as Held;
        this.after(() => checkOutlet(kid));
        return drawRoute(self, shown.route, kid);
      }
    }
  }
}

/**
 * Where a View draws the Route under its own: that Route's View, its pending
 * element while its Static Data loads, its error View if it failed, or
 * `fallback` when there is none, as at a parent's own index.
 *
 * @example
 * html`<main>${Router.outlet(self, html`<p>Pick a project</p>`)}</main>`
 */
export const outlet: (self: Self, fallback?: unknown) => DirectiveResult =
  directive(OutletDirective);
