// oxlint-disable-next-line no-restricted-imports -- a link watches its place on screen, which only an effect may do.
import { use, useEffect, useRef, useState } from 'react';
import type { AnchorHTMLAttributes } from 'react';
import { linkOf, linkPreload } from '../../../shared/routing/mount/index.ts';
import type { LinkOptions } from '../../../shared/routing/mount/index.ts';
import { ModelContext, useFrame } from './outlet.tsx';

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> &
  LinkOptions;

/**
 * A link to a Route, drawn as a plain `<a href>`.
 *
 * A new tab and a crawler see the real URL; a plain click moves the app. It
 * has `data-active` when the current Route is it or under it.
 */
export function Link({
  to,
  replace,
  hash,
  resetScroll,
  preload,
  exact,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onTouchStart,
  ...rest
}: LinkProps) {
  const frame = useFrame('Router.Link');
  const options = { to, replace, hash, resetScroll, exact } as LinkOptions;
  const { href, active, click } = linkOf(frame, use(ModelContext)!, options);
  const ref = useRef<HTMLAnchorElement>(null);
  const latest = useRef({ frame, link: { to, preload } });
  latest.current = { frame, link: { to, preload } };
  const [loading] = useState(() => linkPreload(() => latest.current as never));

  useEffect(
    () => (ref.current ? loading.watch(ref.current) : undefined),
    [preload, href, frame],
  );
  useEffect(() => loading.stop, []);

  return (
    <a
      {...rest}
      ref={ref}
      href={href}
      {...(active ? { 'data-active': '' } : {})}
      onClick={(event) => {
        onClick?.(event);
        click(event, rest.target);
      }}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        loading.mouseenter();
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event);
        loading.mouseleave();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        loading.focus();
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event);
        loading.touchstart();
      }}
    />
  );
}
