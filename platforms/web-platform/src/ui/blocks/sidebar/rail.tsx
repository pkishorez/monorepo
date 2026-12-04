import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  BAR_CLASS,
  BAR_MOVE,
  GROUP_TITLE_CLASS,
  HEADING_CLASS,
  LINK_CLASS,
  PATH_CLASS,
  RAIL_CLASS,
  TITLE_CLASS,
} from './styles.ts';

/*
 * What a sidebar lists: sections, each a heading and its links hanging
 * off one line, in groups if it has them. A heading is a heading, not a
 * button: the whole map is in view at once, and the reader finds their
 * place by it.
 *
 * The current link is marked by a bar on its section's line, placed by
 * its distance from the top of the line, so neither the page nor the list
 * scrolling under it can make it jump: it slides from link to link inside
 * a section, and appears in place the first time, or in a new section.
 * They need no `Sidebar` around them, so a column the app draws itself
 * lists the same way.
 */

export type SidebarSectionProps = Omit<ComponentProps<'section'>, 'title'> & {
  /** Its heading. */
  readonly title: ReactNode;
  /** A line in mono under the heading, such as an import path. */
  readonly path?: ReactNode;
};

/** A heading, and the line its `SidebarGroup`s and `SidebarLink`s hang off. */
export function SidebarSection({
  title,
  path,
  children,
  ...props
}: SidebarSectionProps) {
  const heading = useId();
  const list = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  // Places the bar beside the current link: it slides once it has been
  // placed, and appears in place the first time, or after it was gone. A
  // list not laid out, as a column hidden on a phone, places nothing, and
  // places it again once it is.
  const place = useRef(() => {});
  place.current = () => {
    const mark = bar.current;
    const shown = list.current?.querySelector<HTMLElement>(
      '[aria-current=page]',
    );
    if (!mark) return;
    if (!shown || shown.offsetHeight === 0) {
      mark.style.opacity = '0';
      placed.current = false;
      return;
    }
    mark.style.transition = placed.current ? BAR_MOVE : 'none';
    mark.style.transform = `translateY(${shown.offsetTop + 6}px)`;
    mark.style.height = `${shown.offsetHeight - 12}px`;
    mark.style.opacity = '1';
    placed.current = true;
  };
  useLayoutEffect(() => place.current());
  useEffect(() => {
    const at = list.current;
    if (!at || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => place.current());
    watch.observe(at);
    return () => watch.disconnect();
  }, []);

  return (
    <section aria-labelledby={heading} {...props}>
      <h2 id={heading} className={HEADING_CLASS}>
        <span className={TITLE_CLASS}>{title}</span>
        {path !== undefined && <span className={PATH_CLASS}>{path}</span>}
      </h2>
      <ul ref={list} className={RAIL_CLASS}>
        <span ref={bar} aria-hidden className={BAR_CLASS} />
        {children}
      </ul>
    </section>
  );
}

export type SidebarGroupProps = Omit<ComponentProps<'li'>, 'title'> & {
  /** Its title, over its links; none for a group that needs no name. */
  readonly title?: ReactNode;
};

/** Links that belong together on a section's line, under a title. */
export function SidebarGroup({
  title,
  className,
  children,
  ...props
}: SidebarGroupProps) {
  return (
    <li {...props} className={cn('group/sidebar-group', className)}>
      {title !== undefined && <p className={GROUP_TITLE_CLASS}>{title}</p>}
      <ul>{children}</ul>
    </li>
  );
}

export type SidebarLinkProps = ComponentProps<'a'> & {
  /** Whether it is where the reader is: marked by the bar, and `aria-current="page"`. */
  readonly current?: boolean;
  /** The element it draws as, such as a router's link: an `<a>` by default. */
  readonly render?: RenderProp;
};

/**
 * One link on a section's line. Made current, it scrolls the nearest
 * element marked `data-sidebar-scroll` to bring itself into view, if it
 * is out of it, without scrolling the page.
 */
export function SidebarLink({
  current = false,
  render,
  className,
  ...props
}: SidebarLinkProps) {
  const item = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!current) return;
    const link = item.current;
    const list = link?.closest<HTMLElement>('[data-sidebar-scroll]');
    if (!link || !list) return;
    const top =
      link.getBoundingClientRect().top -
      list.getBoundingClientRect().top +
      list.scrollTop;
    if (top < list.scrollTop || top > list.scrollTop + list.clientHeight - 48)
      list.scrollTop = top - list.clientHeight / 3;
  }, [current]);
  return (
    <li ref={item}>
      {renderElement(
        'a',
        {
          ...props,
          'data-sidebar-link': '',
          'aria-current': current ? 'page' : undefined,
          className: cn(LINK_CLASS, className),
        },
        render,
      )}
    </li>
  );
}
