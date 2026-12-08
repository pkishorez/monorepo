import { cn } from '../../foundations/index.ts';
import { CONTROL, POPUP } from '../../shared/index.ts';

/*
 * Every class DateTimePicker draws with. The trigger is the box an Input
 * is typed in, so it lines up with the fields around it. The panel is the
 * layer every popup shares: presets, the month with its selects, the
 * days, then the time. A day is a thumb's size on touch and shadcn's
 * under a mouse; the chosen one is filled with the primary color, today
 * is marked with a dot. UI SDK marks the chosen day `data-selected` with
 * no value, which shadcn's `data-selected:` misses, so it is matched as
 * `data-[selected]:`.
 */

/** The box that shows the moment chosen and opens the panel. */
export const TRIGGER_CLASS = cn(
  CONTROL,
  'cursor-default justify-start text-start select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground',
);

/** The moment chosen, or the placeholder in a quieter color. */
export const VALUE_CLASS =
  'min-w-0 flex-1 truncate tabular-nums data-placeholder:text-muted-foreground';

/** The panel. As wide as seven days, and narrower where the screen is. */
export const CONTENT_CLASS = cn(
  POPUP,
  'w-[calc(7*var(--spacing-control)+1.5rem)] max-w-(--available-width) gap-3 p-3',
);

/** The presets, in a row that wraps. */
export const PRESETS_CLASS = 'flex flex-wrap gap-1.5';

/** The month shown, between the buttons that turn it. */
export const HEADER_CLASS = 'flex items-center gap-1';

/** The month's and the year's selects, side by side. */
export const SELECTS_CLASS =
  'flex min-w-0 flex-1 items-center justify-center gap-1';

/** A select's box: only its words and a chevron, washed when pointed at. */
export const SELECT_BOX_CLASS = cn(
  'relative flex items-center rounded-lg text-label text-foreground',
  'hover:bg-foreground/5 has-focus-visible:outline-2 has-focus-visible:outline-ring',
);

/** The native select, its own look taken away, filling its box. */
export const SELECT_CLASS = cn(
  'h-control-sm cursor-default appearance-none bg-transparent ps-2 pe-6 outline-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
);

/** The chevron at a select's end. */
export const SELECT_CHEVRON_CLASS =
  'pointer-events-none absolute end-1.5 size-3.5 text-muted-foreground';

/** The days: a table of seven columns. */
export const GRID_CLASS = 'w-full border-collapse';

/** A weekday's name over its column. */
export const WEEKDAY_CLASS =
  'h-7 p-0 text-center text-caption font-normal text-muted-foreground';

/** A day: a square button's size, its number centered. */
export const DAY_CLASS = cn(
  'relative size-control p-0 text-center align-middle text-control tabular-nums',
  'cursor-default rounded-lg outline-none select-none',
  'transition-[color,background-color] duration-150 ease-out',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'not-data-disabled:not-data-[selected]:hover:bg-foreground/5',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'data-outside:text-muted-foreground',
  'data-disabled:text-muted-foreground/50',
  'data-today:after:absolute data-today:after:bottom-1.5 data-today:after:start-1/2 data-today:after:size-1 data-today:after:-translate-x-1/2 data-today:after:rounded-full data-today:after:bg-current data-today:after:content-[""]',
  'data-[selected]:bg-primary data-[selected]:text-primary-foreground',
);

/** The time, with its zone under it. */
export const TIME_CLASS = cn(
  'flex flex-col gap-1.5 border-t-(length:--hairline) border-border pt-3',
);

export const TIME_ROW_CLASS = 'flex items-center justify-between gap-3';

/** The time's name, beside its input. */
export const TIME_LABEL_CLASS = 'text-label';

/** The time input: the field box, as wide as its segments. */
export const TIME_INPUT_CLASS = cn(
  CONTROL,
  'w-auto gap-0 tabular-nums',
  'has-focus-visible:border-ring has-focus-visible:outline-2 has-focus-visible:-outline-offset-1 has-focus-visible:outline-ring',
  '[&_[data-slot=time-input-segment]]:rounded-sm [&_[data-slot=time-input-segment]]:px-0.5 [&_[data-slot=time-input-segment]]:outline-none',
  '[&_[data-slot=time-input-segment]:focus]:bg-primary [&_[data-slot=time-input-segment]:focus]:text-primary-foreground',
  '[&_[data-slot=time-input-segment][data-type=literal]]:px-0 [&_[data-slot=time-input-segment][data-type=literal]]:text-muted-foreground',
  '[&_[data-slot=time-input-segment][data-empty]]:text-muted-foreground',
);

/** The device's time zone, which the time is in. */
export const ZONE_CLASS = 'text-caption text-muted-foreground';
