import type { On, VNode, VNodeChildren, VNodeData } from 'snabbdom';
import { h } from 'snabbdom/build/h.js';
import { linkOf, linkPreload } from '../../../shared/routing/mount/index.ts';
import type { LinkOptions } from '../../../shared/routing/mount/index.ts';
import { part } from '../view/index.ts';
import type { Drawn, Part } from '../view/index.ts';
import { frameAt, modelOf } from './frame.ts';

/** What `Router.link` takes: where it goes, and Snabbdom's own data for its `<a>`. */
export type LinkProps = LinkOptions &
  Pick<
    VNodeData,
    'attrs' | 'class' | 'dataset' | 'hook' | 'key' | 'on' | 'props' | 'style'
  >;

const heard = (
  own: On | undefined,
  added: Readonly<Record<string, (event: never) => void>>,
): On => {
  const on: Record<string, unknown> = { ...own };
  for (const [name, hear] of Object.entries(added))
    on[name] = on[name] ? [on[name], hear] : hear;
  return on as On;
};

const drawLink = (
  part: Part,
  { to, replace, hash, resetScroll, preload, exact, ...data }: LinkProps,
  children: VNodeChildren,
): Drawn => {
  const frame = frameAt(part, 'Router.link');
  const options = { to, replace, hash, resetScroll, exact } as LinkOptions;
  const read = () => linkOf(frame, modelOf(frame), options);
  const { href, active, click } = read();
  part.watch(frame.router.subscribe, () => read().active !== active);

  const latest = part.keep('latest', () => ({ frame, link: { to, preload } }));
  latest.link = { to, preload };
  const loading = part.keep(
    'loading',
    () => linkPreload(() => latest as never),
    ({ stop }) => stop(),
  );
  part.once(`watch ${String(preload)} ${href}`, () =>
    loading.watch(part.root.elm as Element),
  );

  const { key: _key, attrs, on, ...rest } = data;
  return h(
    'a',
    {
      ...rest,
      attrs: { ...attrs, href, ...(active && { 'data-active': '' }) },
      on: heard(on, {
        click: (event: MouseEvent) =>
          click(event, attrs?.['target'] as string | undefined),
        mouseenter: loading.mouseenter,
        mouseleave: loading.mouseleave,
        focus: loading.focus,
        touchstart: loading.touchstart,
      }),
    },
    children,
  );
};

/**
 * A link to a Route, drawn as a plain `<a href>`:
 * `Router.link({ to: routes.Home() }, 'home')`.
 *
 * A new tab and a crawler see the real URL; a plain click moves the app. It
 * has `data-active` when the current Route is it or under it.
 */
export const link = (props: LinkProps, children: VNodeChildren = []): VNode =>
  part('kabuki-link', drawLink, [props, children], props.key);
