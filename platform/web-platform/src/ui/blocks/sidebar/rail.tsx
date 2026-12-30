import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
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

  const placeBar = useRef(() => {});
  placeBar.current = () => {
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
  useLayoutEffect(() => placeBar.current());
  useEffect(() => {
    const at = list.current;
    if (!at || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => placeBar.current());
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
 * One link on a section's line.
 *
 * Made current, it scrolls the nearest element marked `data-sidebar-scroll`
 * to bring itself into view, if it is out of it, without scrolling the page.
 */
export function SidebarLink({
  current = false,
  render,
  className,
  onClick,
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
          onClick: (event: MouseEvent<HTMLAnchorElement>) => {
            feedback('change');
            onClick?.(event);
          },
          'data-sidebar-link': '',
          'aria-current': current ? 'page' : undefined,
          className: cn(LINK_CLASS, className),
        },
        render,
      )}
    </li>
  );
}
