import { CheckIcon, ChevronRightIcon } from 'lucide-react';
import { Children, createContext, useContext, useId } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { Settle, SettlingGround } from '../settle/index.ts';
import { StatusDot } from '../status-dot/index.ts';
import type { StatusDotProps } from '../status-dot/index.ts';
import {
  CAPTION_CLASS,
  CARD_CLASS,
  CHECK_CLASS,
  CHEVRON_CLASS,
  CHOSEN_CLASS,
  DIVIDER_CLASS,
  FIRST_CLASS,
  GLYPH_CLASS,
  GROUND_CLASS,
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
  SETTLING_CARD_CLASS,
  TEXT_CLASS,
  TITLE_CLASS,
} from './styles.ts';
import type { ListDivider } from './styles.ts';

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

const rowsInPageOrList = (list: HTMLElement): ReadonlyArray<HTMLElement> => {
  const scope = list.closest<HTMLElement>('[data-place]');
  const lists = scope
    ? Array.from(scope.querySelectorAll<HTMLElement>('[data-list-navigable]'))
    : [list];
  return lists.flatMap((each) =>
    Array.from(each.querySelectorAll<HTMLElement>(ROWS)),
  );
};

const moveFocusAmongRows = (event: KeyboardEvent<HTMLUListElement>) => {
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
  const rows = rowsInPageOrList(event.currentTarget);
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

const Settling = createContext(false);

/**
 * The rows, edge to edge past the gutter, or with `card` in one surface.
 *
 * With `settles`, a row that comes or goes does so in view, and the others
 * make room: give each a `key`. With `navigable`, ↑/↓ move focus between
 * rows, Home/End go to the ends and Enter opens. In a `Page`, its navigable
 * lists are one run.
 */
export function List({
  card = false,
  navigable = false,
  settles = false,
  className,
  children,
  ...props
}: {
  readonly 'aria-label'?: string;
  readonly card?: boolean;
  readonly navigable?: boolean;
  readonly settles?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const hasGround = card && settles;
  const list = (
    <ul
      aria-label={props['aria-label']}
      data-list-card={card || undefined}
      data-list-navigable={navigable || undefined}
      onKeyDown={navigable ? moveFocusAmongRows : undefined}
      className={cn(
        hasGround ? SETTLING_CARD_CLASS : card ? CARD_CLASS : LIST_CLASS,
        !hasGround && className,
      )}
    >
      <Settling value={settles}>
        {settles ? <Settle as="li">{children}</Settle> : children}
      </Settling>
    </ul>
  );
  if (!hasGround) return list;
  return (
    <div className={cn('relative', className)}>
      <SettlingGround
        rows={Children.toArray(children).length}
        className={GROUND_CLASS}
      />
      {list}
    </div>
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
  const settling = useContext(Settling);
  const Item = settling ? 'div' : 'li';
  return (
    <Item
      className={cn(
        ITEM_CLASS,
        FIRST_CLASS[settling ? 'settling' : 'still'],
        DIVIDER_CLASS[divider],
        className,
      )}
    >
      {children}
    </Item>
  );
}

/**
 * A row's classes: its lead, text and end in a line.
 *
 * It is at least `min-h-row` for one line or `min-h-row-2` for two. Use
 * `press` for a row that opens something. Pair it with `ROW_DATA`.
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
 * A status dot in a box as tall as the first line beside it.
 *
 * That line is `title` (the default, a `ListTitle`), `label`, `caption` or
 * `body`. In a one-line row it centers on the row.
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
 * A row's checkbox, on the first line like a dot.
 *
 * Its box is 20px wide at every pointer, so the text after it starts in
 * the same place at either size. Use `divider="check"` on its `ListItem`.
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

/**
 * What a row is, as an icon on a soft square.
 *
 * It is for a thing, or a plus in a row that adds one. Use
 * `divider="glyph"` on its `ListItem`.
 */
export function ListGlyph({ children }: { readonly children: ReactNode }) {
  return <span className={GLYPH_CLASS}>{children}</span>;
}

/** A row's text: a `ListTitle`, and a `ListCaption` under it, taking the room left. */
export function ListText({ children }: { readonly children: ReactNode }) {
  return <span className={TEXT_CLASS}>{children}</span>;
}

/**
 * A row's title: 16px under a thumb and 14px under a mouse, cut short with an ellipsis.
 *
 * Names, paths and versions are set in it as they are; monospace is for
 * code alone.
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

/**
 * A row that is one of a few to choose from, where choosing is all there is to do.
 *
 * The one chosen has a check at its end. Close what holds the list as it is
 * picked. For a choice that waits for a button, use a `RadioRow`.
 */
export function ListOption({
  title,
  caption,
  lead,
  chosen,
  onChoose,
}: {
  readonly title: ReactNode;
  readonly caption?: ReactNode;
  /** A `ListGlyph` before the text. */
  readonly lead?: ReactNode;
  readonly chosen: boolean;
  readonly onChoose: () => void;
}) {
  const hasLead = lead !== undefined && lead !== null;
  const hasCaption = caption !== undefined && caption !== null;
  return (
    <ListItem divider={hasLead ? 'glyph' : 'text'}>
      <button
        {...ROW_DATA}
        type="button"
        aria-pressed={chosen}
        className={rowClass({ lines: hasCaption ? 2 : 1 })}
        onClick={() => {
          feedback('change');
          onChoose();
        }}
      >
        {lead}
        <ListText>
          <ListTitle>{title}</ListTitle>
          {hasCaption && <ListCaption>{caption}</ListCaption>}
        </ListText>
        {chosen && <CheckIcon aria-hidden className={CHOSEN_CLASS} />}
      </button>
    </ListItem>
  );
}
