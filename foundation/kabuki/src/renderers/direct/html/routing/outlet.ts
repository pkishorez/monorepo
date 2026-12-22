import type { Held } from '../../../../shared/app/index.ts';
import {
  outletOf,
  outsideMount,
} from '../../../../shared/routing/mount/index.ts';
import { Region, html } from '../view/index.ts';
import type { Html, Content } from '../view/index.ts';
import { routeSlot, routerOf } from './frame.ts';
import type { Parts } from './frame.ts';

export const defaultError: Parts['error'] = ({ error, h }) =>
  h.p
    .attr('role', 'alert')
    .children(error instanceof Error ? error.message : String(error));
export const defaultNotFound: Parts['notFound'] = ({ path, h }) =>
  h.p.children('Not found: ', path);

export const outlet = <S>(_: Html<S>, fallback?: Content<S>) =>
  new Region((owner, end) => {
    const frame = routerOf(owner, 'Router.outlet');
    let at: typeof owner | undefined = owner;
    while (at && !frame.here.has(at.instance)) at = at.parent;
    if (!at) throw outsideMount('Router.outlet');
    const instance = at.instance;
    const here = frame.here.get(instance)!;
    here.outlet = true;
    const slot = routeSlot(owner, end, frame);
    return {
      update() {
        const props = owner.watch(instance.subscribe, () => instance.props);
        const children = owner.watch(
          instance.subscribe,
          () => instance.children,
        );
        const shown = outletOf(here.route, props, children);
        switch (shown._tag) {
          case 'Nothing':
            return slot.other(fallback);
          case 'NotFound':
            return slot.other(frame.notFound({ h: html, path: shown.path }));
          case 'Failed':
            return slot.other(
              shown.route.error({
                h: html,
                error: shown.error,
                retry: () => frame.retry(shown.error.url),
              }),
            );
          case 'Pending':
            return slot.other(shown.route.pending);
          case 'Child':
            return slot.show(shown.route, shown.instance as unknown as Held);
        }
      },
      leave: slot.leave,
    };
  });
