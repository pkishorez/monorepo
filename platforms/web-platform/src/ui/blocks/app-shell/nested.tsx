import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import { motion, useReducedMotion } from 'motion/react';
import { createContext, useContext, useId } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Skeleton } from '../../components/skeleton/index.ts';
import {
  CURRENT_WASH_CLASS,
  GROUP_CLASS,
  GROUP_LINK_CLASS,
  GROUP_LINK_LABEL_CLASS,
  GROUP_ROWS_CLASS,
  GROUP_TITLE_CLASS,
  ITEM_CLASS,
  ITEM_LABEL_CLASS,
  ITEM_SIDE_CLASS,
  MARK_SPRING,
  NESTED_END_CLASS,
  NESTED_HEADER_CLASS,
  NESTED_LOADING_CLASS,
  NESTED_SCROLL_CLASS,
  NESTED_TITLE_CLASS,
  NOTE_CLASS,
} from './styles.ts';

/*
 * An entry's nested panel: a header with its title and a button or two,
 * then its rows, in groups or not. Its title shows at once; while its
 * rows load it shows their shape instead. Pressing any link or button in
 * it shuts the drawer below `md`. The current row's wash slides to it from the one
 * before. ↑ and ↓, Home and End move the keyboard among its links.
 */

const WashContext = createContext('');

export type NestedProps = {
  /** Its title, in the header: "Chats". */
  readonly title: ReactNode;
  /** What a screen reader calls it, when `title` isn't plain text. */
  readonly 'aria-label'?: string;
  /** Buttons at the header's end: a `ghost` `size="icon"` Button, such as New. */
  readonly end?: ReactNode;
  /** Whether its rows are still loading: their shape shows instead. */
  readonly loading?: boolean;
  /** Its rows: `NestedItem`s, `NestedGroup`s, a `NestedNote`. */
  readonly children?: ReactNode;
};

/** A nested panel: its header, then its rows. */
export function Nested({
  title,
  end,
  loading = false,
  children,
  ...props
}: NestedProps) {
  const wash = useId();
  const heading = useId();
  return (
    <WashContext value={wash}>
      <section
        data-nested
        data-place="nested"
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-label'] ? undefined : heading}
        aria-busy={loading || undefined}
        className="flex min-h-0 flex-1 flex-col"
      >
        <header className={NESTED_HEADER_CLASS}>
          <h2 id={heading} className={NESTED_TITLE_CLASS}>
            {title}
          </h2>
          {end !== undefined && end !== null && (
            <div className={NESTED_END_CLASS}>{end}</div>
          )}
        </header>
        <div onKeyDown={moveAmongLinks} className={NESTED_SCROLL_CLASS}>
          {loading ? <Loading /> : children}
        </div>
      </section>
    </WashContext>
  );
}

function Loading() {
  return (
    <div aria-hidden className={NESTED_LOADING_CLASS}>
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-2/5" />
    </div>
  );
}

export type NestedItemProps = {
  /** A router's link to its page: `<Link to={…} />`. */
  readonly link: RenderProp;
  /** Whether its page is the one shown. */
  readonly current?: boolean;
  /** Before the label, such as a StatusDot. */
  readonly start?: ReactNode;
  /** After it, such as how long ago. */
  readonly end?: ReactNode;
  /** Its label, cut to one line. */
  readonly children: ReactNode;
};

/** One row: a link to a page, its label, and what sits either side. */
export function NestedItem({
  link,
  current = false,
  start,
  end,
  children,
}: NestedItemProps) {
  const wash = useContext(WashContext);
  const still = useReducedMotion() === true;
  return renderElement(
    'a',
    {
      'aria-current': current ? 'page' : undefined,
      'data-nested-link': '',
      className: ITEM_CLASS,
      children: (
        <>
          {current && (
            <motion.span
              layoutId={`${wash}-wash`}
              transition={still ? { duration: 0 } : MARK_SPRING}
              className={CURRENT_WASH_CLASS}
            />
          )}
          {start !== undefined && start !== null && (
            <span className={ITEM_SIDE_CLASS}>{start}</span>
          )}
          <span className={ITEM_LABEL_CLASS}>{children}</span>
          {end !== undefined && end !== null && (
            <span className={ITEM_SIDE_CLASS}>{end}</span>
          )}
        </>
      ),
    },
    link,
  );
}

export type NestedGroupProps = {
  /** Its title: a Computer's name, with a StatusDot before it. */
  readonly title: ReactNode;
  /** A router's link, when the group has a page of its own. */
  readonly link?: RenderProp;
  /** Whether that page is the one shown. */
  readonly current?: boolean;
  /** Its rows. */
  readonly children?: ReactNode;
};

/**
 * Rows under a title. A group with a page of its own is their parent: its
 * title is a row in the foreground, and its rows step in under it.
 */
export function NestedGroup({
  title,
  link,
  current = false,
  children,
}: NestedGroupProps) {
  const heading = useId();
  const wash = useContext(WashContext);
  const still = useReducedMotion() === true;
  if (link === undefined)
    return (
      <section aria-labelledby={heading} className={GROUP_CLASS}>
        <div id={heading} className={GROUP_TITLE_CLASS}>
          {title}
        </div>
        {children}
      </section>
    );
  return (
    <section aria-labelledby={heading} className={GROUP_CLASS}>
      {renderElement(
        'a',
        {
          id: heading,
          'aria-current': current ? 'page' : undefined,
          'data-nested-link': '',
          className: GROUP_LINK_CLASS,
          children: (
            <>
              {current && (
                <motion.span
                  layoutId={`${wash}-wash`}
                  transition={still ? { duration: 0 } : MARK_SPRING}
                  className={CURRENT_WASH_CLASS}
                />
              )}
              <span className={GROUP_LINK_LABEL_CLASS}>{title}</span>
            </>
          ),
        },
        link,
      )}
      <div className={GROUP_ROWS_CLASS}>{children}</div>
    </section>
  );
}

/** A quiet line among the rows: why there are none, or what they wait for. */
export function NestedNote({ children }: { readonly children: ReactNode }) {
  return <p className={NOTE_CLASS}>{children}</p>;
}

const LINKS = '[data-nested-link]';

/** ↑/↓ to the link before or after the focused one, Home/End to the ends. */
function moveAmongLinks(event: KeyboardEvent<HTMLDivElement>) {
  const { key } = event;
  if (
    key !== 'ArrowDown' &&
    key !== 'ArrowUp' &&
    key !== 'Home' &&
    key !== 'End'
  )
    return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target as HTMLElement;
  const links = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(LINKS),
  );
  const at = links.indexOf(target);
  if (at < 0) return;
  const next =
    key === 'Home'
      ? 0
      : key === 'End'
        ? links.length - 1
        : Math.min(
            Math.max(at + (key === 'ArrowDown' ? 1 : -1), 0),
            links.length - 1,
          );
  event.preventDefault();
  links[next]?.focus();
}
