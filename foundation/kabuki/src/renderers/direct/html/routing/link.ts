import { linkOf, linkPreload } from '../../../../shared/routing/mount/index.ts';
import type { LinkOptions } from '../../../../shared/routing/mount/index.ts';
import type { RouterModel } from '../../../../shared/routing/router/index.ts';
import type { Content, Html } from '../view/index.ts';
import { routerOf } from './frame.ts';

export const link = <S>(
  h: Html<S>,
  {
    children,
    ...options
  }: Omit<LinkOptions, 'to'> & {
    to: LinkOptions['to'] | ((self: S) => LinkOptions['to']);
    children: Content<S>;
  },
) =>
  h.a.children(children).bind((owner, node) => {
    const element = node as HTMLAnchorElement;
    const frame = routerOf(owner, 'Router.link');
    const current = (): LinkOptions => ({
      ...options,
      to:
        typeof options.to === 'function'
          ? options.to(owner.self as S)
          : options.to,
    });
    const drawn = () =>
      linkOf(frame, frame.instance.model as RouterModel, current());
    const load = linkPreload(() => ({ frame, link: current() }));
    const left = new AbortController();
    let stop: (() => void) | undefined;
    if (owner.live) {
      const { signal } = left;
      element.addEventListener(
        'click',
        (e) => drawn().click(e, element.target),
        { signal },
      );
      const { mouseenter, mouseleave, focus, touchstart } = load;
      for (const [type, listener] of Object.entries({
        mouseenter,
        mouseleave,
        focus,
        touchstart,
      }))
        element.addEventListener(type, listener, { signal, passive: true });
    }
    return {
      update() {
        const active = owner.watch(
          frame.instance.subscribe,
          () => drawn().active,
        );
        element.toggleAttribute('data-active', !!active);
        const href = drawn().href;
        if (element.getAttribute('href') !== href) {
          element.setAttribute('href', href);
          stop?.();
          if (owner.live) stop = load.watch(element);
        }
      },
      leave() {
        stop?.();
        load.stop();
        left.abort();
      },
    };
  });
