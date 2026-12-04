import { ChevronRightIcon } from 'lucide-react';
import { useId } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { StatusDot } from '../status-dot/index.ts';
import type { StatusDotProps } from '../status-dot/index.ts';
import {
  CAPTION_CLASS,
  CHECK_CLASS,
  CHEVRON_CLASS,
  DIVIDER_CLASS,
  ITEM_CLASS,
  LEAD_CLASS,
  LEAD_LINE_CLASS,
  LIST_CLASS,
  PRESS_CLASS,
  ROW_CLASS,
  ROW_LINES_CLASS,
  SECTION_CLASS,
  SECTION_HEADER_CLASS,
  SECTION_TITLE_CLASS,
  TEXT_CLASS,
  TITLE_CLASS,
} from './styles.ts';
import type { ListDivider } from './styles.ts';

/*
 * Rows, as a settings screen or a list of things has them: flat, edge to
 * edge, with a hairline between that starts where the text does. The
 * spacing, the insets, the dot's alignment and the denser rows under a
 * mouse are built in, so a screen only says what each row holds: a lead
 * (`ListDot`, `ListCheck`), its text (`ListText` with a `ListTitle` and
 * a `ListCaption`) and an end. A row is the app's own `button` or link,
 * drawn with `rowClass` and marked with `ROW_DATA`, so a navigable list
 * can move between them.
 */

/** A list's header and the list: 28px under what is above. */
export function ListSection({
  title,
  end,
  className,
  children,
}: {
  readonly title?: ReactNode;
  /** Beside the title, at the end: a count, a state, a small button. */
  readonly end?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const heading = useId();
  const titled = title !== undefined && title !== null;
  return (
    <section
      aria-labelledby={titled ? heading : undefined}
      className={cn(SECTION_CLASS, className)}
    >
      {(titled || end !== undefined) && (
        <div className={SECTION_HEADER_CLASS}>
          {titled && (
            <h2 id={heading} className={SECTION_TITLE_CLASS}>
              {title}
            </h2>
          )}
          {end}
        </div>
      )}
      {children}
    </section>
  );
}

/** Marks a row for a navigable list: spread it on the element drawn with `rowClass`. */
export const ROW_DATA = { 'data-list-row': '' } as const;

const ROWS = '[data-list-row]:not(:disabled):not([aria-disabled="true"])';

// Every row a key can reach from this list: those of every navigable
// list in the same App Shell page or nested panel, in order, so ↑/↓ carry
// on from one section into the next. Elsewhere, the list's own rows.
const reachable = (list: HTMLElement): ReadonlyArray<HTMLElement> => {
  const scope = list.closest<HTMLElement>('[data-place]');
  const lists = scope
    ? Array.from(scope.querySelectorAll<HTMLElement>('[data-list-navigable]'))
    : [list];
  return lists.flatMap((each) =>
    Array.from(each.querySelectorAll<HTMLElement>(ROWS)),
  );
};

/** ↑/↓ to the row before or after the one focus is in, Home/End to the ends. */
const move = (event: KeyboardEvent<HTMLUListElement>) => {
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
  if (target.closest('input,textarea,select,[contenteditable="true"]')) return;
  const rows = reachable(event.currentTarget);
  if (rows.length === 0) return;
  const at = rows.findIndex((row) => row === target || row.contains(target));
  const next =
    key === 'Home'
      ? 0
      : key === 'End'
        ? rows.length - 1
        : at < 0
          ? key === 'ArrowDown'
            ? 0
            : rows.length - 1
          : Math.min(
              Math.max(at + (key === 'ArrowDown' ? 1 : -1), 0),
              rows.length - 1,
            );
  event.preventDefault();
  rows[next]?.focus();
};

/**
 * The rows, edge to edge past the gutter. `navigable`: ↑/↓ move focus
 * between its rows, Home/End to the ends; it opens nothing, Enter does.
 * In an App Shell `Page`, every navigable list in it is one run, so the keys
 * carry on across `ListSection`s.
 */
export function List({
  navigable = false,
  className,
  children,
  ...props
}: {
  readonly 'aria-label'?: string;
  readonly navigable?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <ul
      aria-label={props['aria-label']}
      data-list-navigable={navigable || undefined}
      onKeyDown={navigable ? move : undefined}
      className={cn(LIST_CLASS, className)}
    >
      {children}
    </ul>
  );
}

/**
 * One row's place in the list, and the hairline above it, inset to where
 * the text starts: after nothing (`text`), a dot, a checkbox, a 36px glyph
 * or a 96px thumb; `none` for no line.
 */
export function ListItem({
  divider = 'text',
  className,
  children,
}: {
  readonly divider?: ListDivider;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <li className={cn(ITEM_CLASS, DIVIDER_CLASS[divider], className)}>
      {children}
    </li>
  );
}

/**
 * A row's classes: its lead, text and end in a line, at least
 * `min-h-row` (44px under a thumb, 36px under a mouse) for one line or
 * `min-h-row-2` (56px, 48px) for two. `press` for a row that opens
 * something. Pair it with `ROW_DATA`.
 */
export function rowClass(
  options: { readonly lines?: 1 | 2; readonly press?: boolean } = {},
): string {
  const { lines = 1, press = true } = options;
  return cn(ROW_CLASS, ROW_LINES_CLASS[lines], press && PRESS_CLASS);
}

/** Which line a lead centers on: the role of the text beside it. */
export type ListLine = keyof typeof LEAD_LINE_CLASS;

/**
 * A status dot in a box as tall as the first line beside it, so it
 * centers on that line however many follow: `title` (the default, a
 * `ListTitle`), `label`, `caption` or `body`. In a one-line row it
 * centers on the row.
 */
export function ListDot({
  line = 'title',
  ...props
}: StatusDotProps & { readonly line?: ListLine }) {
  return (
    <span data-list-lead className={cn(LEAD_CLASS, LEAD_LINE_CLASS[line])}>
      <StatusDot {...props} />
    </span>
  );
}

/**
 * A row's checkbox, in a box 20px wide at every pointer, so the text after
 * it starts 32px past the gutter whether the checkbox is drawn at 20px
 * (touch) or 16px (mouse): 48px from a phone's edge. On the first line,
 * like a dot. Use `divider="check"` on its `ListItem`.
 */
export function ListCheck({
  line = 'title',
  children,
}: {
  readonly line?: ListLine;
  readonly children: ReactNode;
}) {
  return (
    <span
      data-list-lead
      className={cn(LEAD_CLASS, LEAD_LINE_CLASS[line], CHECK_CLASS)}
    >
      {children}
    </span>
  );
}

/** A row's text: a `ListTitle`, and a `ListCaption` under it, taking the room left. */
export function ListText({ children }: { readonly children: ReactNode }) {
  return <span className={TEXT_CLASS}>{children}</span>;
}

/**
 * A row's title: 16px under a thumb and 14px under a mouse, cut short
 * with an ellipsis. Names, paths and versions are set in it as they are;
 * monospace is for code alone.
 */
export function ListTitle({ children }: { readonly children: ReactNode }) {
  return <span className={TITLE_CLASS}>{children}</span>;
}

/** What a row says under its title: a caption, in the muted color. */
export function ListCaption({ children }: { readonly children: ReactNode }) {
  return <span className={CAPTION_CLASS}>{children}</span>;
}

/** The chevron at the end of a row that opens a screen. */
export function ListChevron() {
  return <ChevronRightIcon aria-hidden className={CHEVRON_CLASS} />;
}
